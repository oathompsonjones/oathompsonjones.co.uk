import { NextResponse } from "next/server";
import { getInstagramCachedImagePath } from "../../../../../utils/instagramImageCache";
import { readFile } from "fs/promises";

const CONTENT_TYPES: Record<string, string> = {
    avif: "image/avif",
    gif: "image/gif",
    jpg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
};

/**
 * Serves an image from the persistent Instagram image cache.
 * @param _request - The incoming HTTP request.
 * @param context - The route context.
 * @param context.params - Dynamic route parameters.
 * @returns The cached image, or a 404 response.
 */
export async function GET(
    _request: Request,
    context: { params: Promise<{ filename: string; }>; },
): Promise<NextResponse> {
    const { filename } = await context.params;
    const path = getInstagramCachedImagePath(filename);

    if (path === null)
        return new NextResponse(null, { status: 404 });

    try {
        const image = await readFile(path);
        const extension = filename.split(".").at(-1) ?? "";
        const headers = new Headers();

        headers.set("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800");
        const contentType = CONTENT_TYPES[extension];

        if (contentType === undefined)
            return new NextResponse(null, { status: 404 });

        headers.set("Content-Length", String(image.length));
        headers.set("Content-Type", contentType);
        headers.set("X-Content-Type-Options", "nosniff");

        return new NextResponse(image, { headers });
    } catch {
        return new NextResponse(null, { status: 404 });
    }
}
