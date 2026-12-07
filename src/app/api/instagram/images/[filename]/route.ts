import { readFile } from "fs/promises";
import { NextResponse } from "next/server";
import { getInstagramCachedImagePath } from "../../../../utils/instagramImageCache";

const CONTENT_TYPES: Record<string, string> = {
    avif: "image/avif",
    gif: "image/gif",
    jpg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
};

/**
 * Serves an image from the persistent Instagram image cache.
 * @param params - Dynamic route parameters.
 * @returns The cached image, or a 404 response.
 */
export async function GET(
    _request: Request,
    { params }: { params: Promise<{ filename: string; }>; },
): Promise<NextResponse> {
    const { filename } = await params;
    const path = getInstagramCachedImagePath(filename);

    if (path === null)
        return new NextResponse(null, { status: 404 });

    try {
        const image = await readFile(path);
        const extension = filename.split(".").at(-1) ?? "";

        return new NextResponse(image, {
            headers: {
                "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
                "Content-Length": String(image.length),
                "Content-Type": CONTENT_TYPES[extension],
                "X-Content-Type-Options": "nosniff",
            },
        });
    } catch {
        return new NextResponse(null, { status: 404 });
    }
}
