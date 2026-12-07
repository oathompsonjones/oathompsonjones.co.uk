import { createHash, randomUUID } from "crypto";
import { mkdir, readFile, rename, writeFile } from "fs/promises";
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
        const content = await readFile(join(CACHE_DIRECTORY, `${key}.json`), "utf8");
        const page = JSON.parse(content) as InstagramPage;

        if (!Array.isArray(page.posts) || typeof page.pageInfo.hasNextPage !== "boolean")
            return null;

        return page;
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
        await mkdir(CACHE_DIRECTORY, { recursive: true });

        const key = getPageKey(after, size);
        const destination = join(CACHE_DIRECTORY, `${key}.json`);
        const temporary = join(CACHE_DIRECTORY, `${key}.${randomUUID()}.tmp`);

        await writeFile(temporary, JSON.stringify(page), "utf8");
        await rename(temporary, destination);

        return true;
    } catch {
        // Metadata caching is best-effort; a cache write must not break the live gallery.
        return false;
    }
}
