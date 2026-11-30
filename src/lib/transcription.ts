import { config } from "./config";
import type { Transcript, TranscriptSegment } from "./types";

/**
 * Transcribes audio with Azure AI Speech "fast transcription"
 * (https://learn.microsoft.com/azure/ai-services/speech-service/fast-transcription-create).
 * Returns speaker-separated segments.
 */
export async function transcribe(audio: Blob, filename: string): Promise<Transcript> {
  const { key, region, endpoint, locales, maxSpeakers } = config.azureSpeech;
  if (!key || (!region && !endpoint)) {
    throw new Error(
      "Transcription is not configured: set AZURE_SPEECH_KEY and AZURE_SPEECH_REGION.",
    );
  }
  const base = endpoint
    ? endpoint.replace(/\/+$/, "")
    : `https://${region}.api.cognitive.microsoft.com`;
  const url = `${base}/speechtotext/transcriptions:transcribe?api-version=2024-11-15`;

  const form = new FormData();
  form.append("audio", audio, filename);
  form.append(
    "definition",
    JSON.stringify({
      locales,
      diarization: { enabled: true, maxSpeakers },
    }),
  );

  const res = await fetch(url, {
    method: "POST",
    headers: { "Ocp-Apim-Subscription-Key": key },
    body: form,
    signal: AbortSignal.timeout(30 * 60 * 1000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Azure Speech returned ${res.status}: ${body.slice(0, 500)}`);
  }
  return parseAzureResponse(await res.json());
}

type AzurePhrase = {
  offsetMilliseconds?: number;
  text?: string;
  speaker?: number;
};
type AzureResponse = {
  durationMilliseconds?: number;
  phrases?: AzurePhrase[];
  combinedPhrases?: { text?: string }[];
};

/** Converts Azure's phrase list into segments, merging consecutive phrases from the same speaker. */
export function parseAzureResponse(data: AzureResponse): Transcript {
  const segments: TranscriptSegment[] = [];
  for (const p of data.phrases ?? []) {
    const text = (p.text ?? "").trim();
    if (!text) continue;
    const speaker = typeof p.speaker === "number" ? p.speaker : null;
    const last = segments[segments.length - 1];
    if (last && last.speaker === speaker) {
      last.text += " " + text;
    } else {
      segments.push({ speaker, startMs: p.offsetMilliseconds ?? 0, text });
    }
  }
  if (segments.length === 0) {
    const text = (data.combinedPhrases ?? []).map((c) => c.text ?? "").join(" ").trim();
    if (text) segments.push({ speaker: null, startMs: 0, text });
  }
  return { durationMs: data.durationMilliseconds ?? null, segments };
}

export function formatTimestamp(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(h ? 2 : 1, "0");
  const ss = String(s).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function transcriptToText(t: Transcript): string {
  return t.segments
    .map(
      (s) =>
        `[${formatTimestamp(s.startMs)}] ${s.speaker != null ? `Speaker ${s.speaker}` : "Speaker"}: ${s.text}`,
    )
    .join("\n");
}

/** Dev-only stand-in used when MOCK_AI=true. */
export async function mockTranscribe(): Promise<Transcript> {
  await new Promise((r) => setTimeout(r, 1500));
  return {
    durationMs: 184000,
    segments: [
      { speaker: 1, startMs: 0, text: "Hi, it's Sam from the sales team. Thanks for taking the call. You mentioned you're planning a new warehouse?" },
      { speaker: 2, startMs: 9000, text: "Yes, we're looking at a 1,200 square metre building in Hamilton. We'd like to break ground in about two months." },
      { speaker: 1, startMs: 21000, text: "Great. Do you have a budget in mind, and are you the one signing off on it?" },
      { speaker: 2, startMs: 27000, text: "Roughly eight hundred thousand. I'll make the call together with our CFO, Priya." },
      { speaker: 1, startMs: 38000, text: "Perfect. I'll send through a preliminary quote by Friday and we can book a site visit next week." },
      { speaker: 2, startMs: 47000, text: "Sounds good. Please send it to my email and copy Priya." },
    ],
  };
}
