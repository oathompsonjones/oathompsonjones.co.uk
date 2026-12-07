import { randomUUID } from "crypto";
import { mkdir, readFile, rename, writeFile } from "fs/promises";
import { createHash } from "crypto";
import { join } from "path";
import type { InstagramPage } from "actions/instagram";

const CACHE_DIRECTORY = process.env.INSTAGRAM_METADATA_CACHE_DIR
    ?? join(process.cwd(), ".cache", "instagram", "metadata");

/**
 * Generates a filesystem-safe key for a cursor-based page.
 * @param after - The Instagram pagination cursor, or null for the first page.
 * @returns A stable cache key.
 */
function getPageKey(after: string | null, size: number): string {
    const cursor = after ?? "first";

    return createHash("sha256").update(`${cursor}:${size}`).digest("hex");
}

/**
 * Reads the last successfully fetched copy of a gallery page.
 * @param after - The Instagram pagination cursor, or null for the first page.
 * @returns The cached page, or null when no valid snapshot exists.
 */
export async function getCachedInstagramPage(after: string | null, size: number): Promise<InstagramPage | null> {
    try {
        const content = await readFile(join(CACHE_DIRECTORY, `${getPageKey(after, size)}.json`), "utf8");
        const page = JSON.parse(content) as InstagramPage;

        if (!Array.isArray(page.posts) || typeof page.pageInfo?.hasNextPage !== "boolean")
            return null;

        return page;
    } catch {
        return null;
    }
}

/**
 * Persists a successfully fetched gallery page for use during Instagram outages.
 * @param after - The Instagram pagination cursor, or null for the first page.
 * @param page - The page to persist, including locally rewritten image URLs.
 * @returns A promise that resolves once the snapshot has been written.
 */
export async function saveInstagramPage(after: string | null, size: number, page: InstagramPage): Promise<void> {
    try {
        await mkdir(CACHE_DIRECTORY, { recursive: true });

        const destination = join(CACHE_DIRECTORY, `${getPageKey(after)}.json`);
        const temporary = join(CACHE_DIRECTORY, `${getPageKey(after, size)}.${randomUUID()}.tmp`);

        await writeFile(temporary, JSON.stringify(page), "utf8");
        await rename(temporary, destination);
    } catch {
        // Metadata caching is best-effort; a cache write must not break the live gallery.
    }
}
