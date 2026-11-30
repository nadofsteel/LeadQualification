import { describe, expect, it } from "vitest";
import { formatTimestamp, parseAzureResponse, transcriptToText } from "@/lib/transcription";

describe("parseAzureResponse", () => {
  it("merges consecutive phrases from the same speaker", () => {
    const t = parseAzureResponse({
      durationMilliseconds: 65000,
      phrases: [
        { offsetMilliseconds: 0, text: "Hello.", speaker: 1 },
        { offsetMilliseconds: 1500, text: "How are you?", speaker: 1 },
        { offsetMilliseconds: 4000, text: "Good thanks.", speaker: 2 },
        { offsetMilliseconds: 6000, text: "  ", speaker: 2 },
        { offsetMilliseconds: 62000, text: "Bye.", speaker: 1 },
      ],
    });
    expect(t.durationMs).toBe(65000);
    expect(t.segments).toEqual([
      { speaker: 1, startMs: 0, text: "Hello. How are you?" },
      { speaker: 2, startMs: 4000, text: "Good thanks." },
      { speaker: 1, startMs: 62000, text: "Bye." },
    ]);
    expect(transcriptToText(t)).toContain("[1:02] Speaker 1: Bye.");
  });

  it("falls back to combined text when there are no phrases", () => {
    const t = parseAzureResponse({ combinedPhrases: [{ text: "Just text." }] });
    expect(t.segments).toEqual([{ speaker: null, startMs: 0, text: "Just text." }]);
    expect(t.durationMs).toBeNull();
  });
});

describe("formatTimestamp", () => {
  it("formats minutes and hours", () => {
    expect(formatTimestamp(5000)).toBe("0:05");
    expect(formatTimestamp(754000)).toBe("12:34");
    expect(formatTimestamp(3723000)).toBe("1:02:03");
  });
});
