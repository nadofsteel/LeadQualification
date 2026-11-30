export type Qualification = "pending" | "qualified" | "disqualified";

export const QUALIFICATION_LABELS: Record<Qualification, string> = {
  pending: "Not reviewed",
  qualified: "Qualified",
  disqualified: "Disqualified",
};

/** Edit these lists to match how your team qualifies leads. */
export const REASONS: Record<Exclude<Qualification, "pending">, string[]> = {
  qualified: [
    "Clear project / need",
    "Budget confirmed",
    "Decision maker engaged",
    "Timeline within 3 months",
    "Requested quote or site visit",
    "Other",
  ],
  disqualified: [
    "No budget",
    "No current need",
    "Not the decision maker",
    "Timeline too far out",
    "Went with a competitor",
    "Outside our product range",
    "Outside our service area",
    "Unresponsive",
    "Duplicate lead",
    "Other",
  ],
};

export function isQualification(v: unknown): v is Qualification {
  return v === "pending" || v === "qualified" || v === "disqualified";
}
