import Link from "next/link";
import { QualificationBadge, StatusBadge } from "@/components/Badges";
import { QualifyDialog } from "@/components/QualifyDialog";
import { RowActions } from "@/components/RowActions";
import { formatDateTime, formatDuration, suggestionText } from "@/lib/format";
import { canEdit } from "@/lib/permissions";
import { isStale, parseSummary, type RecordingRow } from "@/lib/recordings";
import type { CurrentUser } from "@/lib/session";

export function RecordingHeader({
  rec,
  user,
  active,
}: {
  rec: RecordingRow;
  user: CurrentUser;
  active: "transcript" | "summary";
}) {
  const editable = canEdit(user, rec);
  const summary = parseSummary(rec);
  const stale = isStale(rec);
  const title = [rec.lead_name, rec.company].filter(Boolean).join(" · ") || rec.original_filename;
  const tab = (key: typeof active, label: string, enabled: boolean) =>
    enabled ? (
      <Link
        href={`/recordings/${rec.id}/${key}`}
        className={`border-b-2 px-1 pb-2 text-sm font-medium ${
          active === key ? "border-brand text-brand" : "border-transparent text-gray-600 hover:text-gray-900"
        }`}
      >
        {label}
      </Link>
    ) : (
      <span className="border-b-2 border-transparent px-1 pb-2 text-sm text-gray-400">{label}</span>
    );

  return (
    <div className="space-y-4">
      <Link href="/" className="text-sm text-gray-600 hover:text-gray-900">
        ← All recordings
      </Link>
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold">{title}</h1>
            <p className="mt-1 text-sm text-gray-600">
              Uploaded by {rec.owner_name} · {formatDateTime(rec.created_at)}
              {rec.duration_seconds != null && <> · {formatDuration(rec.duration_seconds)}</>}
            </p>
            <div className="mt-1">
              <StatusBadge status={rec.status} stale={stale} />
            </div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              <QualificationBadge value={rec.qualification} />
              {editable && (
                <QualifyDialog
                  id={rec.id}
                  leadLabel={title}
                  qualification={rec.qualification}
                  reason={rec.qualification_reason}
                  notes={rec.qualification_notes}
                  suggestion={summary ? suggestionText(summary) : null}
                />
              )}
            </div>
            {rec.qualification_reason && (
              <p className="max-w-sm text-right text-sm text-gray-700">
                {rec.qualification_reason}
                {rec.qualification_notes && (
                  <span className="block text-xs text-gray-500">{rec.qualification_notes}</span>
                )}
              </p>
            )}
            {editable && (
              <RowActions
                id={rec.id}
                leadName={rec.lead_name}
                company={rec.company}
                filename={rec.original_filename}
                canRetry={rec.status === "failed" || rec.status === "ready" || stale}
                retryLabel={rec.status === "ready" ? "Regenerate summary" : "Retry"}
                afterDelete="/"
              />
            )}
          </div>
        </div>
        <audio controls preload="metadata" src={`/api/recordings/${rec.id}/audio`} className="mt-4 w-full" />
        <div className="mt-1 text-right">
          <a href={`/api/recordings/${rec.id}/audio?download`} className="text-xs text-gray-500 hover:text-gray-800">
            Download {rec.original_filename}
          </a>
        </div>
        {rec.status === "failed" && rec.error && (
          <p className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700">Processing failed: {rec.error}</p>
        )}
        <nav className="mt-4 flex gap-6 border-b border-gray-200">
          {tab("summary", "Summary & action points", !!rec.summary_json)}
          {tab("transcript", "Transcript", !!rec.transcript_json)}
        </nav>
      </div>
    </div>
  );
}
