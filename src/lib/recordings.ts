import { getDb } from "./db";
import type { Qualification } from "./reasons";
import type { CallSummary, RecordingStatus, Transcript } from "./types";

export type RecordingRow = {
  id: string;
  owner_email: string;
  owner_name: string;
  lead_name: string;
  company: string;
  original_filename: string;
  stored_filename: string;
  mime_type: string;
  size_bytes: number;
  duration_seconds: number | null;
  status: RecordingStatus;
  error: string | null;
  transcript_json: string | null;
  summary_json: string | null;
  qualification: Qualification;
  qualification_reason: string;
  qualification_notes: string;
  qualified_by: string | null;
  qualified_at: string | null;
  created_at: string;
  updated_at: string;
};

/** Processing that hasn't progressed for this long is treated as stuck (e.g. the server restarted). */
export const STALE_PROCESSING_MS = 30 * 60 * 1000;

const SELECT = `SELECT r.*, COALESCE(u.name, r.owner_email) AS owner_name
                FROM recordings r LEFT JOIN users u ON u.email = r.owner_email`;

const now = () => new Date().toISOString();

export function upsertUser(email: string, name: string) {
  const ts = now();
  getDb()
    .prepare(
      `INSERT INTO users (email, name, created_at, last_login) VALUES (?, ?, ?, ?)
       ON CONFLICT(email) DO UPDATE SET name = excluded.name, last_login = excluded.last_login`,
    )
    .run(email.toLowerCase(), name || email, ts, ts);
}

export type ListFilter = {
  ownerEmail?: string;
  qualification?: Qualification;
  search?: string;
};

export function listRecordings(filter: ListFilter = {}): RecordingRow[] {
  const where: string[] = [];
  const params: unknown[] = [];
  if (filter.ownerEmail) {
    where.push("r.owner_email = ?");
    params.push(filter.ownerEmail.toLowerCase());
  }
  if (filter.qualification) {
    where.push("r.qualification = ?");
    params.push(filter.qualification);
  }
  if (filter.search) {
    where.push(
      "(r.lead_name LIKE ? OR r.company LIKE ? OR r.original_filename LIKE ? OR u.name LIKE ?)",
    );
    const like = `%${filter.search}%`;
    params.push(like, like, like, like);
  }
  const sql = `${SELECT} ${where.length ? "WHERE " + where.join(" AND ") : ""}
               ORDER BY r.created_at DESC LIMIT 500`;
  return getDb().prepare(sql).all(...params) as RecordingRow[];
}

export function getRecording(id: string): RecordingRow | undefined {
  return getDb().prepare(`${SELECT} WHERE r.id = ?`).get(id) as
    | RecordingRow
    | undefined;
}

export function createRecording(r: {
  id: string;
  ownerEmail: string;
  leadName: string;
  company: string;
  originalFilename: string;
  storedFilename: string;
  mimeType: string;
  sizeBytes: number;
}) {
  const ts = now();
  getDb()
    .prepare(
      `INSERT INTO recordings (id, owner_email, lead_name, company, original_filename,
         stored_filename, mime_type, size_bytes, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'queued', ?, ?)`,
    )
    .run(
      r.id,
      r.ownerEmail.toLowerCase(),
      r.leadName,
      r.company,
      r.originalFilename,
      r.storedFilename,
      r.mimeType,
      r.sizeBytes,
      ts,
      ts,
    );
}

export function setStatus(id: string, status: RecordingStatus, error: string | null = null) {
  getDb()
    .prepare(`UPDATE recordings SET status = ?, error = ?, updated_at = ? WHERE id = ?`)
    .run(status, error, now(), id);
}

export function saveTranscript(id: string, transcript: Transcript) {
  getDb()
    .prepare(
      `UPDATE recordings SET transcript_json = ?, duration_seconds = ?, updated_at = ? WHERE id = ?`,
    )
    .run(
      JSON.stringify(transcript),
      transcript.durationMs != null ? transcript.durationMs / 1000 : null,
      now(),
      id,
    );
}

/** Saves the summary and fills in lead/company if the rep left them blank at upload. */
export function saveSummary(id: string, summary: CallSummary) {
  getDb()
    .prepare(
      `UPDATE recordings SET summary_json = ?,
         lead_name = CASE WHEN lead_name = '' THEN ? ELSE lead_name END,
         company   = CASE WHEN company = '' THEN ? ELSE company END,
         status = 'ready', error = NULL, updated_at = ?
       WHERE id = ?`,
    )
    .run(
      JSON.stringify(summary),
      summary.customer_name ?? "",
      summary.company ?? "",
      now(),
      id,
    );
}

export function updateQualification(
  id: string,
  q: { qualification: Qualification; reason: string; notes: string; by: string },
) {
  const reviewed = q.qualification !== "pending";
  getDb()
    .prepare(
      `UPDATE recordings SET qualification = ?, qualification_reason = ?, qualification_notes = ?,
         qualified_by = ?, qualified_at = ?, updated_at = ? WHERE id = ?`,
    )
    .run(
      q.qualification,
      reviewed ? q.reason : "",
      q.notes,
      reviewed ? q.by.toLowerCase() : null,
      reviewed ? now() : null,
      now(),
      id,
    );
}

export function updateLeadDetails(id: string, leadName: string, company: string) {
  getDb()
    .prepare(`UPDATE recordings SET lead_name = ?, company = ?, updated_at = ? WHERE id = ?`)
    .run(leadName, company, now(), id);
}

export function deleteRecording(id: string) {
  getDb().prepare(`DELETE FROM recordings WHERE id = ?`).run(id);
}

export function isProcessing(r: Pick<RecordingRow, "status">) {
  return r.status === "queued" || r.status === "transcribing" || r.status === "summarizing";
}

export function isStale(r: Pick<RecordingRow, "status" | "updated_at">, at = Date.now()) {
  return isProcessing(r) && at - Date.parse(r.updated_at) > STALE_PROCESSING_MS;
}

export function parseTranscript(r: RecordingRow): Transcript | null {
  return r.transcript_json ? (JSON.parse(r.transcript_json) as Transcript) : null;
}

export function parseSummary(r: RecordingRow): CallSummary | null {
  return r.summary_json ? (JSON.parse(r.summary_json) as CallSummary) : null;
}
