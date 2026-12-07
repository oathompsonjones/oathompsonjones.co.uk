/* eslint-disable spaced-comment -- Turbopack magic comments require this exact syntax. */
import { createHash, randomUUID } from "crypto";
import { mkdir, readFile, readdir, rename, writeFile } from "fs/promises";
import type { InstagramPage } from "../actions/instagram";
import { join } from "path";

const CACHE_DIRECTORY = process.env.INSTAGRAM_METADATA_CACHE_DIR ??
    join(process.cwd(), ".cache", "instagram", "metadata");

/**
 * Generates a filesystem-safe key for a cursor-based page and page size.
 * @param after - The Instagram pagination cursor, or null for the first page.
 * @param size - The number of posts requested for the page.
 * @returns A stable cache key.
 */
function getPageKey(after: string | null, size: number): string {
    return createHash("sha256").update(`${after ?? "first"}:${size}`).digest("hex");
}

/**
 * Reads the last successfully fetched copy of a gallery page.
 * @param after - The Instagram pagination cursor, or null for the first page.
 * @param size - The number of posts requested for the page.
 * @returns The cached page, or null when no valid snapshot exists.
 */
export async function getCachedInstagramPage(after: string | null, size: number): Promise<InstagramPage | null> {
    try {
        const key = getPageKey(after, size);
        const cachePath = join(/*turbopackIgnore: true*/ CACHE_DIRECTORY, `${key}.json`);
        const content = await readFile(/*turbopackIgnore: true*/ cachePath, "utf8");
        const page = JSON.parse(content) as InstagramPage;

        if (!Array.isArray(page.posts) || typeof page.pageInfo.hasNextPage !== "boolean")
            return null;

        return page;
    } catch {
        return null;
    }
}

/**
 * Collects image URLs referenced by every retained metadata snapshot.
 * Returns null if any snapshot cannot be read or validated, so cleanup fails safely.
 * @returns All retained image URLs, or null when the snapshot set is uncertain.
 */
export async function getCachedImageRefs(): Promise<string[] | null> {
    try {
        const entries = await readdir(/*turbopackIgnore: true*/ CACHE_DIRECTORY, { withFileTypes: true });
        const snapshots = entries.filter((entry) => entry.isFile() && entry.name.endsWith(".json"));
        const snapshotReferences = await Promise.all(snapshots.map(async (entry): Promise<string[] | null> => {
            const cachePath = join(/*turbopackIgnore: true*/ CACHE_DIRECTORY, entry.name);
            const content = await readFile(/*turbopackIgnore: true*/ cachePath, "utf8");
            const page = JSON.parse(content) as InstagramPage;

            if (!Array.isArray(page.posts) || typeof page.pageInfo.hasNextPage !== "boolean")
                return null;

            const references: string[] = [];

            for (const post of page.posts) {
                if (post.media_type === "CAROUSEL_ALBUM") {
                    if (!Array.isArray(post.children.data))
                        return null;

                    for (const child of post.children.data) {
                        if (typeof child.media_url !== "string")
                            return null;

                        references.push(child.media_url);
                    }
                } else {
                    if (typeof post.media_url !== "string")
                        return null;

                    references.push(post.media_url);
                }
            }

            return references;
        }));

        if (snapshotReferences.some((references) => references === null))
            return null;

        return snapshotReferences.flatMap((references) => references ?? []);
    } catch {
        return null;
    }
}

/**
 * Persists a successfully fetched gallery page for use during Instagram outages.
 * @param after - The Instagram pagination cursor, or null for the first page.
 * @param size - The number of posts requested for the page.
 * @param page - The page to persist, including locally rewritten image URLs.
 * @returns Whether the snapshot was successfully written.
 */
export async function saveInstagramPage(after: string | null, size: number, page: InstagramPage): Promise<boolean> {
    try {
        await mkdir(/*turbopackIgnore: true*/ CACHE_DIRECTORY, { recursive: true });

        const key = getPageKey(after, size);
        const destination = join(/*turbopackIgnore: true*/ CACHE_DIRECTORY, `${key}.json`);
        const temporary = join(/*turbopackIgnore: true*/ CACHE_DIRECTORY, `${key}.${randomUUID()}.tmp`);

        await writeFile(/*turbopackIgnore: true*/ temporary, JSON.stringify(page), "utf8");
        await rename(/*turbopackIgnore: true*/ temporary, /*turbopackIgnore: true*/ destination);

        return true;
    } catch {
        // Metadata caching is best-effort; a cache write must not break the live gallery.
        return false;
    }
}
