import { access, mkdir, rename, writeFile } from "fs/promises";
import { randomUUID } from "crypto";
import { join } from "path";
import type { Post, BeholdPost } from "actions/instagram";

const CACHE_DIRECTORY = process.env.INSTAGRAM_IMAGE_CACHE_DIR
    ?? join(process.cwd(), ".cache", "instagram");
const IMAGE_TYPES: Record<string, string> = {
    "image/avif": "avif",
    "image/gif": "gif",
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
};
const MAX_IMAGE_SIZE = 20 * 1024 * 1024;

/**
 * Checks that an Instagram media URL points at an expected image CDN.
 * @param value - The URL to validate.
 * @returns Whether the URL is an allowed HTTPS CDN URL.
 */
function isAllowedMediaUrl(value: string): boolean {
    try {
        const url = new URL(value);

        return url.protocol === "https:"
            && (url.hostname.endsWith(".cdninstagram.com") || url.hostname.endsWith(".fbcdn.net"));
    } catch {
        return false;
    }
}

/**
 * Downloads an Instagram image once and stores it atomically in the local cache.
 * @param key - Stable cache key for the post image.
 * @param sourceUrl - Current Instagram CDN URL.
 * @returns A local API URL, or the original URL if caching fails.
 */
async function cacheImage(key: string, sourceUrl: string): Promise<string> {
    if (!/^[a-zA-Z0-9_-]+$/.test(key) || !isAllowedMediaUrl(sourceUrl))
        return sourceUrl;

    try {
        await mkdir(CACHE_DIRECTORY, { recursive: true });

        // Media IDs remain stable even when Instagram rotates its CDN URL.
        for (const extension of Object.values(IMAGE_TYPES)) {
            const filename = `${key}.${extension}`;

            try {
                await access(join(CACHE_DIRECTORY, filename));
                return `/api/instagram/images/${filename}`;
            } catch {
                // Try the next supported image extension.
            }
        }

        const response = await fetch(sourceUrl, { cache: "no-store" });

        if (!response.ok || !isAllowedMediaUrl(response.url))
            return sourceUrl;

        const contentType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
        const extension = IMAGE_TYPES[contentType];
        const contentLength = Number(response.headers.get("content-length") ?? 0);

        if (!extension || contentLength > MAX_IMAGE_SIZE)
            return sourceUrl;

        const image = Buffer.from(await response.arrayBuffer());

        if (image.length === 0 || image.length > MAX_IMAGE_SIZE)
            return sourceUrl;

        const filename = `${key}.${extension}`;
        const destination = join(CACHE_DIRECTORY, filename);
        const temporary = join(CACHE_DIRECTORY, `${filename}.${randomUUID()}.tmp`);

        await writeFile(temporary, image);
        await rename(temporary, destination);

        return `/api/instagram/images/${filename}`;
    } catch {
        // Keep the gallery usable if the CDN or local filesystem is unavailable.
        return sourceUrl;
    }
}

/**
 * Replaces Instagram CDN URLs with local cached URLs for a page of posts.
 * Carousel children use their parent post ID and child index as stable keys.
 * @param posts - Instagram Graph API or Behold posts.
 * @returns Posts with cached local image URLs where downloads succeeded.
 */
export async function cacheInstagramPostImages<T extends Post | BeholdPost>(posts: T[]): Promise<T[]> {
    return Promise.all(posts.map(async (post) => {
        const behold = "mediaUrl" in post;
        const mediaType = behold ? post.mediaType : post.media_type;

        if (mediaType === "CAROUSEL_ALBUM") {
            const children = behold ? post.children : post.children.data;
            const cachedChildren = await Promise.all(children.map(async (child, index) => ({
                ...child,
                ...(behold
                    ? { mediaUrl: await cacheImage(`${post.id}_${index}`, child.mediaUrl) }
                    : { media_url: await cacheImage(`${post.id}_${index}`, child.media_url) }),
            })));

            return (behold
                ? { ...post, children: cachedChildren }
                : { ...post, children: { data: cachedChildren } }) as T;
        }

        return (behold
            ? { ...post, mediaUrl: await cacheImage(post.id, post.mediaUrl) }
            : { ...post, media_url: await cacheImage(post.id, post.media_url) }) as T;
    }));
}

/**
 * Returns the on-disk path for a validated cached image filename.
 * @param filename - Cache filename from the image route.
 * @returns A safe path, or null for invalid filenames.
 */
export function getInstagramCachedImagePath(filename: string): string | null {
    if (!/^[a-zA-Z0-9_-]+\.(avif|gif|jpg|png|webp)$/.test(filename))
        return null;

    return join(CACHE_DIRECTORY, filename);
}
