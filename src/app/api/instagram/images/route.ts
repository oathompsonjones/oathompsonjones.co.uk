import { NextResponse } from "next/server";
import { join } from "path";
import { readdir } from "fs/promises";

/**
 * Returns a list of URLs to every full image in the cached Instagram images folder.
 * @returns A JSON response containing the list of full image URLs or an error message.
 */
export async function GET(): Promise<NextResponse> {
    try {
        const cacheDir = join(process.cwd(), ".cache", "instagram");
        const files = await readdir(cacheDir);

        const fullResolutionImages = files
            .filter((file) => file.endsWith(".jpg"))
            .sort();

        return NextResponse.json(fullResolutionImages);
    } catch (error) {
        return NextResponse.json(
            { error: "Failed to read cache directory" },
            { status: 500 },
        );
    }
}
