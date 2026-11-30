import fs from "node:fs";
import { Readable } from "node:stream";
import { NextResponse, type NextRequest } from "next/server";
import { getRecording } from "@/lib/recordings";
import { getCurrentUser } from "@/lib/session";
import { storedPath } from "@/lib/storage";

export const runtime = "nodejs";

/** Streams a recording to any signed-in user, with Range support so the player can seek. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const { id } = await ctx.params;
  const rec = getRecording(id);
  if (!rec) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const file = storedPath(rec.stored_filename);
  let size: number;
  try {
    size = (await fs.promises.stat(file)).size;
  } catch {
    return NextResponse.json({ error: "Audio file missing" }, { status: 404 });
  }

  const download = req.nextUrl.searchParams.has("download");
  const headers: Record<string, string> = {
    "Content-Type": rec.mime_type,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
    "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(rec.original_filename)}`,
  };

  const range = req.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
  if (range && (range[1] || range[2])) {
    let start: number;
    let end: number;
    if (range[1]) {
      start = Number(range[1]);
      end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    } else {
      start = Math.max(0, size - Number(range[2]));
      end = size - 1;
    }
    if (start > end || start >= size) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    }
    const stream = Readable.toWeb(fs.createReadStream(file, { start, end })) as ReadableStream;
    return new Response(stream, {
      status: 206,
      headers: {
        ...headers,
        "Content-Range": `bytes ${start}-${end}/${size}`,
        "Content-Length": String(end - start + 1),
      },
    });
  }

  const stream = Readable.toWeb(fs.createReadStream(file)) as ReadableStream;
  return new Response(stream, { headers: { ...headers, "Content-Length": String(size) } });
}
