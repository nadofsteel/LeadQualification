import type { Qualification } from "@/lib/reasons";
import { QUALIFICATION_LABELS } from "@/lib/reasons";
import type { RecordingStatus } from "@/lib/types";

const Q_STYLES: Record<Qualification, string> = {
  pending: "bg-gray-100 text-gray-700",
  qualified: "bg-green-100 text-green-800",
  disqualified: "bg-red-100 text-red-800",
};

export function QualificationBadge({ value }: { value: Qualification }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${Q_STYLES[value]}`}>
      {QUALIFICATION_LABELS[value]}
    </span>
  );
}

const S_LABELS: Record<RecordingStatus, string> = {
  queued: "Queued",
  transcribing: "Transcribing…",
  summarizing: "Summarising…",
  ready: "Ready",
  failed: "Failed",
};

export function StatusBadge({ status, stale }: { status: RecordingStatus; stale?: boolean }) {
  if (stale) {
    return <span className="text-xs font-medium text-amber-700">Stuck – retry</span>;
  }
  const busy = status === "queued" || status === "transcribing" || status === "summarizing";
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium ${
        status === "failed" ? "text-red-700" : busy ? "text-blue-700" : "text-gray-600"
      }`}
    >
      {busy && <span className="h-2 w-2 animate-pulse rounded-full bg-blue-500" />}
      {S_LABELS[status]}
    </span>
  );
}
