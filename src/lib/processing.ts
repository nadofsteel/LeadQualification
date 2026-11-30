import { config } from "./config";
import {
  getRecording,
  saveSummary,
  saveTranscript,
  setStatus,
  parseTranscript,
} from "./recordings";
import { openStoredBlob } from "./storage";
import { mockSummarize, summarize } from "./summarize";
import { mockTranscribe, transcribe } from "./transcription";

const running = new Set<string>();

/**
 * Transcribes and summarises a recording. Runs in the background after the upload
 * response is sent. If a transcript already exists, only the summary is redone.
 */
export async function processRecording(id: string): Promise<void> {
  if (running.has(id)) return;
  running.add(id);
  try {
    const rec = getRecording(id);
    if (!rec) return;

    let transcript = parseTranscript(rec);
    if (!transcript) {
      setStatus(id, "transcribing");
      transcript = config.mockAi
        ? await mockTranscribe()
        : await transcribe(
            await openStoredBlob(rec.stored_filename, rec.mime_type),
            rec.original_filename,
          );
      saveTranscript(id, transcript);
    }

    setStatus(id, "summarizing");
    const summary = config.mockAi ? await mockSummarize() : await summarize(transcript);
    saveSummary(id, summary);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Processing recording ${id} failed:`, err);
    setStatus(id, "failed", message.slice(0, 1000));
  } finally {
    running.delete(id);
  }
}
