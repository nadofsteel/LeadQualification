import { randomUUID } from "node:crypto";
import fs from "node:fs";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { after, NextResponse, type NextRequest } from "next/server";
import { config } from "@/lib/config";
import { processRecording } from "@/lib/processing";
import { createRecording, upsertUser } from "@/lib/recordings";
import { getCurrentUser } from "@/lib/session";
import { deleteStored, ensureUploadDir, extensionFor, storedPath } from "@/lib/storage";

export const runtime = "nodejs";

const ALLOWED_EXTENSIONS = new Set([
  "mp3", "m4a", "mp4", "wav", "ogg", "oga", "opus", "webm", "flac", "aac", "wma", "amr", "3gp",
]);

class TooLargeError extends Error {}

/**
 * Upload a recording. The file is sent as the raw request body (so large files stream
 * straight to disk); metadata travels in the query string.
 */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const params = req.nextUrl.searchParams;
  const originalFilename = (params.get("filename") ?? "").trim().slice(0, 255);
  const leadName = (params.get("leadName") ?? "").trim().slice(0, 200);
  const company = (params.get("company") ?? "").trim().slice(0, 200);
  const ext = extensionFor(originalFilename);
  const mimeType = (req.headers.get("content-type") ?? "").split(";")[0] || "application/octet-stream";

  if (!originalFilename || !ALLOWED_EXTENSIONS.has(ext)) {
    return NextResponse.json(
      { error: `Unsupported file type. Allowed: ${[...ALLOWED_EXTENSIONS].join(", ")}` },
      { status: 400 },
    );
  }
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > config.maxUploadBytes) {
    return NextResponse.json({ error: "File is too large" }, { status: 413 });
  }
  if (!req.body) return NextResponse.json({ error: "No file received" }, { status: 400 });

  const id = randomUUID();
  const storedFilename = `${id}.${ext}`;
  await ensureUploadDir();

  let size = 0;
  const limit = new Transform({
    transform(chunk: Buffer, _enc, cb) {
      size += chunk.length;
      if (size > config.maxUploadBytes) cb(new TooLargeError("File is too large"));
      else cb(null, chunk);
    },
  });

  try {
    await pipeline(
      Readable.fromWeb(req.body as import("node:stream/web").ReadableStream),
      limit,
      fs.createWriteStream(storedPath(storedFilename)),
    );
  } catch (err) {
    await deleteStored(storedFilename);
    if (err instanceof TooLargeError) {
      return NextResponse.json({ error: "File is too large" }, { status: 413 });
    }
    throw err;
  }
  if (size === 0) {
    await deleteStored(storedFilename);
    return NextResponse.json({ error: "The file is empty" }, { status: 400 });
  }

  upsertUser(user.email, user.name);
  createRecording({
    id,
    ownerEmail: user.email,
    leadName,
    company,
    originalFilename,
    storedFilename,
    mimeType,
    sizeBytes: size,
  });

  after(() => processRecording(id));
  return NextResponse.json({ id }, { status: 201 });
}
