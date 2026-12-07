"use server";

/* eslint-disable @typescript-eslint/naming-convention */
import { cacheInstagramPostImages, pruneInstagramImageCache } from "../utils/instagramImageCache";
import { getCachedInstagramImageReferences, getCachedInstagramPage, saveInstagramPage } from "../utils/instagramMetadataCache";
import { readFile, writeFile } from "fs/promises";
import type { ActionResponse } from ".";

const DEFAULT_PAGE_SIZE = 3;

type BasePost = {
    caption?: string;
    comments_count?: number;
    id: string;
    like_count?: number;
    media_url: string;
    permalink: string;
    timestamp: string;
    username: "oathompsonjones";
};

type CarouselPost = BasePost & {
    children: {
        data: Array<{
            id: string;
            media_type: SingleMediaType;
            media_url: string;
        }>;
    };
    media_type: MediaType;
};

type SinglePost = BasePost & {
    media_type: SingleMediaType;
};

export type Post = CarouselPost | SinglePost;

type SingleMediaType = "IMAGE" | "VIDEO";

type MediaType = SingleMediaType | "CAROUSEL_ALBUM";

type TokenRes = {
    access_token: string;
    expires_in: number;
    token_type: "bearer";
};

type DataRes = {
    data: Post[];
    paging?: {
        cursors?: {
            after?: string;
            before?: string;
        };
        next?: string;
        previous?: string;
    };
};

export type InstagramPage = {
    pageInfo: {
        endCursor: string | null;
        hasNextPage: boolean;
    };
    posts: Post[];
};

/**
 * Returns a safe Instagram page size.
 * @param size - Requested page size.
 * @returns Clamped page size.
 */
function getSafePageSize(size: number): number {
    if (!Number.isFinite(size) || size <= 0)
        return DEFAULT_PAGE_SIZE;

    return Math.min(Math.floor(size), 20);
}

/* eslint-disable no-await-in-loop */
/**
 * Prunes image files only after verifying the complete cached pagination chain.
 * @param finalCursor - Cursor used to fetch the final page.
 * @param pageSize - Page size used for all cached pages.
 */
async function pruneCompleteInstagramFeed(finalCursor: string | null, pageSize: number): Promise<void> {
    const feedPosts: Post[] = [];
    const visitedCursors = new Set<string | null>();
    let cursor: string | null = null;

    while (!visitedCursors.has(cursor)) {
        visitedCursors.add(cursor);

        const cachedPage = await getCachedInstagramPage(cursor, pageSize);

        if (cachedPage === null)
            return;

        feedPosts.push(...cachedPage.posts);

        if (!cachedPage.pageInfo.hasNextPage) {
            if (cursor === finalCursor) {
                const retainedSnapshotUrls = await getCachedInstagramImageReferences();

                // If any retained snapshot is unreadable, preserve all cached images.
                if (retainedSnapshotUrls !== null)
                    await pruneInstagramImageCache(feedPosts, retainedSnapshotUrls);
            }

            return;
        }

        if (cachedPage.pageInfo.endCursor === null)
            return;

        cursor = cachedPage.pageInfo.endCursor;
    }
}
/* eslint-enable no-await-in-loop */

/**
 * Fetches one cursor-based page of Instagram posts.
 * Falls back to the last persisted page snapshot when the live API is unavailable.
 * @param params - Cursor pagination parameters.
 * @param params.after - Fetches records after this cursor.
 * @param params.size - Number of posts to fetch.
 * @returns A page of Instagram posts.
 */
export async function getInstagramPostsPage({ after = null, size = DEFAULT_PAGE_SIZE }: {
    after?: string | null;
    size?: number;
} = {}): Promise<ActionResponse<InstagramPage>> {
    await refreshToken();

    const pageSize = getSafePageSize(size);
    const fields = [
        "caption",
        "comments_count",
        "id",
        "like_count",
        "media_type",
        "media_url",
        "permalink",
        "timestamp",
        "username",
        "children{id, media_type, media_url}",
    ].join(",");

    const query = new URLSearchParams({
        access_token: process.env.INSTAGRAM_ACCESS_TOKEN,
        fields,
        limit: String(pageSize),
    });

    if (after !== null)
        query.set("after", after);

    const endpoints = [
        process.env.INSTAGRAM_USER_ID
            ? `https://graph.instagram.com/v22.0/${process.env.INSTAGRAM_USER_ID}/media?${query.toString()}`
            : null,
        `https://graph.instagram.com/v22.0/me/media?${query.toString()}`,
        `https://graph.instagram.com/me/media?${query.toString()}`,
    ].filter((endpoint): endpoint is string => endpoint !== null);

    let lastError: Error | null = null;

    try {
        const attempts = await Promise.all(endpoints.map(async (endpoint) => {
            const response = await fetch(endpoint, { cache: "no-store" });

            if (!response.ok) {
                const body = await response.text();

                return {
                    data: null,
                    error: new Error(`Failed to fetch Instagram posts (${response.status}): ${body}`),
                    pageInfo: null,
                };
            }

            const payload = await response.json() as DataRes;
            const endCursor = payload.paging?.cursors?.after ?? null;

            return {
                data: payload.data,
                error: null,
                pageInfo: {
                    endCursor,
                    hasNextPage: Boolean(payload.paging?.next),
                },
            };
        }));

        const firstSuccess = attempts.find(
            (attempt): attempt is {
                data: Post[];
                error: null;
                pageInfo: { endCursor: string | null; hasNextPage: boolean; };
            } => attempt.data !== null,
        );

        if (firstSuccess) {
            const filtered = firstSuccess.data.filter(
                (post) => !post.permalink.startsWith("https://www.instagram.com/reel/"),
            );

            const page: InstagramPage = {
                pageInfo: firstSuccess.pageInfo,
                posts: await cacheInstagramPostImages(filtered),
            };

            const saved = await saveInstagramPage(after, pageSize, page);

            if (saved && !page.pageInfo.hasNextPage)
                await pruneCompleteInstagramFeed(after, pageSize);

            return { data: page, success: true };
        }

        lastError = attempts.find((attempt) => attempt.error !== null)?.error ?? null;
    } catch (error) {
        lastError = error instanceof Error ? error : new Error("Internal server error");
    }

    const cachedPage = await getCachedInstagramPage(after, pageSize);

    if (cachedPage !== null)
        return { data: cachedPage, success: true };

    return {
        error: lastError ?? new Error("Failed to fetch Instagram posts, and no cached page is available."),
        success: false,
    };
}

/**
 * Updates an environment variable in an .env file body.
 * @param fileData - Existing .env file contents.
 * @param key - Environment variable key.
 * @param value - Environment variable value.
 * @returns Updated .env file contents.
 */
function upsertEnvVar(fileData: string, key: string, value: string): string {
    const regex = new RegExp(`^${key}=.*$`, "m");
    const line = `${key}=${value}`;

    if (regex.test(fileData))
        return fileData.replace(regex, line);

    return `${fileData.trimEnd()}\n${line}\n`;
}

/**
 * Fetches the latest Instagram posts.
 * @returns The latest Instagram posts.
 */
async function refreshToken(): Promise<void> {
    const refreshAtEnvKey = "INSTAGRAM_ACCESS_TOKEN_REFRESH_AT";
    const refreshAt = Number.parseInt(process.env.INSTAGRAM_ACCESS_TOKEN_REFRESH_AT || "0", 10);
    const currentAccessToken = process.env.INSTAGRAM_ACCESS_TOKEN;

    if (!Number.isNaN(refreshAt) && Date.now() < refreshAt)
        return;

    if (!currentAccessToken)
        return;

    try {
        const response = await fetch(`https://graph.instagram.com/refresh_access_token?${[
            "grant_type=ig_refresh_token",
            `access_token=${currentAccessToken}`,
        ].join("&")}`);

        if (!response.ok) {
            const body = await response.text();

            throw new Error(`Failed to refresh the access token (${response.status}): ${body}`);
        }

        const { access_token: accessToken } = await response.json() as TokenRes;
        const nextRefreshAt = Date.now() + 24 * 60 * 60 * 1000;

        if (process.env.INSTAGRAM_ACCESS_TOKEN !== currentAccessToken)
            return;

        Object.assign(process.env, {
            INSTAGRAM_ACCESS_TOKEN: accessToken,
            [refreshAtEnvKey]: String(nextRefreshAt),
        });

        try {
            let fileData = await readFile("./.env", "utf8");

            fileData = upsertEnvVar(fileData, "INSTAGRAM_ACCESS_TOKEN", accessToken);
            fileData = upsertEnvVar(fileData, "INSTAGRAM_ACCESS_TOKEN_REFRESH_AT", String(nextRefreshAt));

            await writeFile("./.env", fileData);
        } catch {
            // Ignore filesystem persistence failures in read-only environments.
        }
    } catch (err) {
        // eslint-disable-next-line no-console
        console.error(err instanceof Error ? `${err.name}: ${err.message}\n${err.stack ?? ""}` : String(err));
    }
}

/**
 * Gets all of my Instagram posts.
 * @returns An array of my Instagram posts.
 */
export async function getInstagramPosts(): Promise<ActionResponse<Post[]>> {
    // Refresh the access token if necessary.
    await refreshToken();

    let data: Post[] = [];
    const fields = [
        "caption",
        "comments_count",
        "id",
        "like_count",
        "media_type",
        "media_url",
        "permalink",
        "timestamp",
        "username",
        "children{id, media_type, media_url}",
    ].join(",");

    const query = `fields=${fields}&access_token=${process.env.INSTAGRAM_ACCESS_TOKEN}`;
    const endpoints = [
        process.env.INSTAGRAM_USER_ID
            ? `https://graph.instagram.com/v22.0/${process.env.INSTAGRAM_USER_ID}/media?${query}`
            : null,
        `https://graph.instagram.com/v22.0/me/media?${query}`,
        `https://graph.instagram.com/me/media?${query}`,
    ].filter((endpoint): endpoint is string => endpoint !== null);

    let lastError: Error | null = null;

    try {
        const attempts = await Promise.all(endpoints.map(async (endpoint) => {
            const response = await fetch(endpoint, { cache: "no-store" });

            if (!response.ok) {
                const body = await response.text();

                return {
                    data: null,
                    error: new Error(`Failed to fetch Instagram posts (${response.status}): ${body}`),
                };
            }

            const payload = await response.json() as DataRes;

            return { data: payload.data, error: null };
        }));

        const firstSuccess = attempts.find(
            (attempt): attempt is { data: Post[]; error: null; } => attempt.data !== null,
        );

        if (firstSuccess)
            ({ data } = firstSuccess);

        lastError = attempts.find((attempt) => attempt.error !== null)?.error ?? null;

        if (data.length === 0 && lastError !== null)
            throw lastError;
    } catch (error) {
        return {
            error: error instanceof Error ? error : new Error("Internal server error"),
            success: false,
        };
    }

    const filtered = data.filter(
        (post) => !post.permalink.startsWith("https://www.instagram.com/reel/"),
    );

    return {
        data: await cacheInstagramPostImages(filtered),
        success: true,
    };
}
