export type RecordingStatus =
  | "queued"
  | "transcribing"
  | "summarizing"
  | "ready"
  | "failed";

export type TranscriptSegment = {
  speaker: number | null;
  startMs: number;
  text: string;
};

export type Transcript = {
  durationMs: number | null;
  segments: TranscriptSegment[];
};

export type ActionItem = { action: string; owner: string; due: string | null };

export type CallSummary = {
  summary: string;
  customer_name: string | null;
  company: string | null;
  contact_details: string | null;
  key_points: string[];
  customer_needs: string[];
  objections_or_concerns: string[];
  budget: string | null;
  timeline: string | null;
  decision_maker: string | null;
  action_items: ActionItem[];
  suggested_qualification: "qualified" | "disqualified" | "needs_more_info";
  suggested_qualification_rationale: string;
};
