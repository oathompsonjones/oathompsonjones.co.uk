/* eslint-disable @typescript-eslint/naming-convention */
/* eslint-disable spaced-comment -- Turbopack magic comments require this exact syntax. */
import { access, mkdir, readFile, readdir, rename, stat, unlink, writeFile } from "fs/promises";
import type { Post } from "../actions/instagram";
import { join } from "path";
import { randomUUID } from "crypto";
import sharp from "sharp";

const CACHE_DIRECTORY = process.env.INSTAGRAM_IMAGE_CACHE_DIR ?? join(process.cwd(), ".cache", "instagram");
const IMAGE_TYPES: Record<string, string> = {
    "image/avif": "avif",
    "image/gif": "gif",
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
};
const MAX_IMAGE_SIZE = 20 * 1024 * 1024;
const MAX_REDIRECTS = 5;
const IMAGE_FETCH_TIMEOUT_MS = 15_000;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

/**
 * Checks that an Instagram media URL points at an expected image CDN.
 * @param value - The URL to validate.
 * @returns Whether the URL is an allowed HTTPS CDN URL.
 */
function isAllowedMediaUrl(value: string): boolean {
    try {
        const url = new URL(value);

        return url.protocol === "https:" &&
            (url.hostname.endsWith(".cdninstagram.com") || url.hostname.endsWith(".fbcdn.net"));
    } catch {
        return false;
    }
}

/* eslint-disable no-await-in-loop */
/**
 * Fetches a media URL without automatically following redirects.
 * Every redirect destination is validated before a request is made.
 * @param sourceUrl - The initial Instagram CDN URL.
 * @param signal - Abort signal covering the complete download deadline.
 * @returns The final response, or null for an invalid/excessive redirect.
 */
async function fetchAllowedMediaUrl(sourceUrl: string, signal: AbortSignal): Promise<Response | null> {
    let currentUrl = sourceUrl;

    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
        const response = await fetch(currentUrl, {
            cache: "no-store",
            redirect: "manual",
            signal,
        });

        if (!REDIRECT_STATUSES.has(response.status))
            return response;

        const location = response.headers.get("location");

        if (location === null || redirects === MAX_REDIRECTS)
            return null;

        const nextUrl = new URL(location, currentUrl).toString();

        if (!isAllowedMediaUrl(nextUrl))
            return null;

        currentUrl = nextUrl;
    }

    return null;
}
/* eslint-enable no-await-in-loop */

/**
 * Returns the response body with an explicit nullable type for defensive handling.
 * @param response - The image response.
 * @returns The response body, if available.
 */
function getResponseBody(response: Response): ReadableStream<Uint8Array> | null {
    return response.body;
}

/* eslint-disable no-await-in-loop */
/**
 * Reads an image response while enforcing a hard limit on downloaded bytes.
 * @param response - The response to read.
 * @returns The image bytes, or null if the response exceeds the limit.
 * @throws When the request is aborted while the body is being read.
 */
async function readLimitedImage(response: Response): Promise<Buffer | null> {
    const body = getResponseBody(response);

    if (body === null)
        return null;

    const reader = body.getReader();

    const chunks: Uint8Array[] = [];
    let total = 0;

    try {
        let result = await reader.read();

        while (!result.done) {
            total += result.value.byteLength;

            if (total > MAX_IMAGE_SIZE) {
                await reader.cancel();

                return null;
            }

            chunks.push(result.value);
            result = await reader.read();
        }
    } finally {
        reader.releaseLock();
    }

    return total === 0 ? null : Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)), total);
}
/* eslint-enable no-await-in-loop */

/**
 * Downloads an Instagram image once and stores it atomically in the local cache.
 * @param key - Stable cache key for the post image.
 * @param sourceUrl - Current Instagram CDN URL.
 * @returns A local API URL, or the original URL if caching fails.
 */
/**
 * Finds an original image already stored in the cache.
 * @param key - Stable cache key.
 * @returns The original filename and bytes, if present.
 */
async function findCachedOriginal(key: string): Promise<{ filename: string; image: Buffer; } | null> {
    const filenames = await Promise.all(Object.values(IMAGE_TYPES).map(async (extension) => {
        const filename = `${key}.${extension}`;

        try {
            await access(/*turbopackIgnore: true*/ join(/*turbopackIgnore: true*/ CACHE_DIRECTORY, filename));

            return filename;
        } catch {
            return null;
        }
    }));
    const filename = filenames.find((file) => file !== null);

    if (filename === undefined)
        return null;

    return {
        filename,
        image: await readFile(/*turbopackIgnore: true*/ join(/*turbopackIgnore: true*/ CACHE_DIRECTORY, filename)),
    };
}

/**
 * Downloads and atomically stores an original Instagram image.
 * @param key - Stable cache key.
 * @param sourceUrl - Instagram CDN URL.
 * @returns The original filename and bytes, or null when it cannot be cached.
 */
async function downloadOriginal(key: string, sourceUrl: string): Promise<{ filename: string; image: Buffer; } | null> {
    const signal = AbortSignal.timeout(IMAGE_FETCH_TIMEOUT_MS);
    const response = await fetchAllowedMediaUrl(sourceUrl, signal);

    if (response === null || !response.ok || !isAllowedMediaUrl(response.url))
        return null;

    const contentType = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "";
    const extension = IMAGE_TYPES[contentType];
    const contentLength = Number(response.headers.get("content-length") ?? 0);

    if (extension === undefined || Number.isFinite(contentLength) && contentLength > MAX_IMAGE_SIZE)
        return null;

    const image = await readLimitedImage(response);

    if (image === null)
        return null;

    const filename = `${key}.${extension}`;
    const destination = join(/*turbopackIgnore: true*/ CACHE_DIRECTORY, filename);
    const temporary = join(/*turbopackIgnore: true*/ CACHE_DIRECTORY, `${filename}.${randomUUID()}.tmp`);

    await writeFile(/*turbopackIgnore: true*/ temporary, image);
    await rename(/*turbopackIgnore: true*/ temporary, /*turbopackIgnore: true*/ destination);

    return { filename, image };
}

/**
 * Creates and atomically stores an 800-pixel WebP thumbnail.
 * @param key - Stable cache key.
 * @param image - Original image bytes.
 * @returns The local thumbnail API URL.
 */
async function createThumbnail(key: string, image: Buffer): Promise<string> {
    const filename = `${key}-thumb.webp`;
    const thumbnail = await sharp(image)
        .rotate()
        .resize({ width: 800, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer();
    const temporary = join(/*turbopackIgnore: true*/ CACHE_DIRECTORY, `${filename}.${randomUUID()}.tmp`);

    await writeFile(/*turbopackIgnore: true*/ temporary, thumbnail);
    const destination = join(/*turbopackIgnore: true*/ CACHE_DIRECTORY, filename);

    await rename(/*turbopackIgnore: true*/ temporary, /*turbopackIgnore: true*/ destination);

    return `/api/instagram/images/${filename}`;
}

/**
 * Downloads an Instagram image and serves a cached WebP thumbnail where possible.
 * @param key - Stable cache key for the post image.
 * @param sourceUrl - Current Instagram CDN URL.
 * @returns A local thumbnail URL, original cached URL, or the source URL on failure.
 */
async function cacheImage(key: string, sourceUrl: string): Promise<string> {
    if (!(/^[a-zA-Z0-9_-]+$/).test(key) || !isAllowedMediaUrl(sourceUrl))
        return sourceUrl;

    const thumbnailFilename = `${key}-thumb.webp`;
    const thumbnailPath = join(/*turbopackIgnore: true*/ CACHE_DIRECTORY, thumbnailFilename);
    let originalFilename: string | null = null;

    try {
        await mkdir(/*turbopackIgnore: true*/ CACHE_DIRECTORY, { recursive: true });

        try {
            await access(thumbnailPath);

            return `/api/instagram/images/${thumbnailFilename}`;
        } catch {
            // Generate a thumbnail from an existing original, or download it below.
        }

        const original = await findCachedOriginal(key) ?? await downloadOriginal(key, sourceUrl);

        if (original === null)
            return sourceUrl;

        originalFilename = original.filename;

        return await createThumbnail(key, original.image);
    } catch {
        if (originalFilename !== null)
            return `/api/instagram/images/${originalFilename}`;

        try {
            const original = await findCachedOriginal(key);

            return original === null ? sourceUrl : `/api/instagram/images/${original.filename}`;
        } catch {
            return sourceUrl;
        }
    }
}

/**
 * Replaces Instagram CDN URLs with local cached URLs for a page of posts.
 * Carousel children use their Graph API media IDs as stable keys.
 * @param posts - Instagram Graph API posts.
 * @returns Posts with cached local image URLs where downloads succeeded.
 */
export async function cacheInstagramPostImages(posts: Post[]): Promise<Post[]> {
    return Promise.all(posts.map(async (post) => {
        if (post.media_type === "CAROUSEL_ALBUM") {
            const cachedChildren = await Promise.all(post.children.data.map(async (child) => ({
                ...child,
                media_url: await cacheImage(child.id, child.media_url),
            })));

            return { ...post, children: { data: cachedChildren } };
        }

        return { ...post, media_url: await cacheImage(post.id, post.media_url) };
    }));
}

/**
 * Removes cached images that are no longer referenced by a fully loaded feed.
 * A grace period protects recently written files from concurrent gallery requests.
 * @param posts - Posts from the verified, complete metadata page chain.
 * @param retainedSnapshotUrls - Image URLs referenced by every retained metadata snapshot.
 * @returns A promise that resolves when best-effort cleanup has finished.
 */
export async function pruneInstagramImageCache(posts: Post[], retainedSnapshotUrls: string[]): Promise<void> {
    const referencedKeys = new Set<string>();
    const imageUrlPattern = /^\/api\/instagram\/images\/([a-zA-Z0-9_-]+)\.(?:avif|gif|jpg|png|webp)$/;

    const addImage = (url: string): void => {
        const match = imageUrlPattern.exec(url);

        if (match?.[1] !== undefined)
            referencedKeys.add(match[1].endsWith("-thumb") ? match[1].slice(0, -6) : match[1]);
    };

    retainedSnapshotUrls.forEach(addImage);

    posts.forEach((post) => {
        if (post.media_type === "CAROUSEL_ALBUM") {
            post.children.data.forEach((child) => {
                addImage(child.media_url);
            });
        } else {
            addImage(post.media_url);
        }
    });

    try {
        const entries = await readdir(/*turbopackIgnore: true*/ CACHE_DIRECTORY, { withFileTypes: true });
        const gracePeriod = 24 * 60 * 60 * 1000;

        await Promise.all(entries.map(async (entry) => {
            const filename = entry.name;
            const isOriginal = (/^[a-zA-Z0-9_-]+\.(?:avif|gif|jpg|png|webp)$/).test(filename);
            const isThumbnail = (/^[a-zA-Z0-9_-]+-thumb\.webp$/).test(filename);
            const cacheKey = filename.replace(/(?:-thumb)?\.(?:avif|gif|jpg|png|webp)$/, "");

            if (!entry.isFile() || !isOriginal && !isThumbnail || referencedKeys.has(cacheKey))
                return;

            try {
                const filePath = join(/*turbopackIgnore: true*/ CACHE_DIRECTORY, entry.name);
                const details = await stat(/*turbopackIgnore: true*/ filePath);

                if (Date.now() - details.mtimeMs >= gracePeriod)
                    await unlink(/*turbopackIgnore: true*/ filePath);
            } catch {
                // Ignore files that disappear or become inaccessible during cleanup.
            }
        }));
    } catch {
        // Image cleanup is best-effort and must not affect gallery responses.
    }
}

/**
 * Returns the on-disk path for a validated cached image filename.
 * @param filename - Cache filename from the image route.
 * @returns A safe path, or null for invalid filenames.
 */
export function getInstagramCachedImagePath(filename: string): string | null {
    if (!(/^[a-zA-Z0-9_-]+\.(avif|gif|jpg|png|webp)$/).test(filename))
        return null;

    return join(/*turbopackIgnore: true*/ CACHE_DIRECTORY, filename);
}
