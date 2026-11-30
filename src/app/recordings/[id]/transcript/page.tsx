import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/AutoRefresh";
import { RecordingHeader } from "@/components/RecordingHeader";
import { getRecording, isProcessing, isStale, parseTranscript } from "@/lib/recordings";
import { requireUser } from "@/lib/session";
import { formatTimestamp } from "@/lib/transcription";

export const dynamic = "force-dynamic";

const SPEAKER_COLOURS = ["text-blue-700", "text-emerald-700", "text-purple-700", "text-orange-700", "text-pink-700"];

export default async function TranscriptPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const rec = getRecording((await params).id);
  if (!rec) notFound();
  const transcript = parseTranscript(rec);

  return (
    <div className="space-y-4">
      <AutoRefresh active={!transcript && isProcessing(rec) && !isStale(rec)} />
      <RecordingHeader rec={rec} user={user} active="transcript" />
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        {!transcript ? (
          <p className="text-sm text-gray-500">The transcript isn&apos;t ready yet.</p>
        ) : transcript.segments.length === 0 ? (
          <p className="text-sm text-gray-500">No speech was detected in this recording.</p>
        ) : (
          <>
            <p className="mb-4 text-xs text-gray-500">
              Machine transcription. Speaker labels are automatic and may not be exact.
            </p>
            <div className="space-y-4">
              {transcript.segments.map((s, i) => (
                <div key={i} className="grid grid-cols-[4.5rem_1fr] gap-3">
                  <div className="pt-0.5 text-xs tabular-nums text-gray-400">{formatTimestamp(s.startMs)}</div>
                  <div>
                    <div className={`text-xs font-semibold ${SPEAKER_COLOURS[(s.speaker ?? 0) % SPEAKER_COLOURS.length]}`}>
                      {s.speaker != null ? `Speaker ${s.speaker}` : "Speaker"}
                    </div>
                    <p className="mt-0.5 leading-relaxed text-gray-800">{s.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
