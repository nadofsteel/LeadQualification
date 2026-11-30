const TIME_ZONE = process.env.APP_TIMEZONE ?? "Pacific/Auckland";

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-NZ", {
    timeZone: TIME_ZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatDuration(seconds: number | null): string {
  if (seconds == null) return "";
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const SUGGESTION_LABELS: Record<string, string> = {
  qualified: "Qualified",
  disqualified: "Disqualified",
  needs_more_info: "Needs more info",
};

export function suggestionText(s: {
  suggested_qualification: string;
  suggested_qualification_rationale: string;
}): string {
  return `${SUGGESTION_LABELS[s.suggested_qualification] ?? s.suggested_qualification}. ${s.suggested_qualification_rationale}`;
}
