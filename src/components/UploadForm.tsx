"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

export function UploadForm({ maxMb }: { maxMb: number }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setDone(null);
    const data = new FormData(e.currentTarget);
    const file = data.get("file");
    if (!(file instanceof File) || file.size === 0) {
      setError("Choose a recording to upload.");
      return;
    }
    if (file.size > maxMb * 1024 * 1024) {
      setError(`That file is larger than ${maxMb} MB.`);
      return;
    }
    const qs = new URLSearchParams({
      filename: file.name,
      leadName: String(data.get("leadName") ?? ""),
      company: String(data.get("company") ?? ""),
    });

    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/recordings?${qs}`);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) setProgress(Math.round((ev.loaded / ev.total) * 100));
    };
    xhr.onload = () => {
      setProgress(null);
      if (xhr.status >= 200 && xhr.status < 300) {
        formRef.current?.reset();
        setDone(`Uploaded ${file.name}. The transcript and summary will appear in the table when ready.`);
        router.refresh();
      } else {
        let msg = `Upload failed (${xhr.status}).`;
        try {
          msg = JSON.parse(xhr.responseText).error ?? msg;
        } catch {}
        setError(msg);
      }
    };
    xhr.onerror = () => {
      setProgress(null);
      setError("Upload failed. Check your connection and try again.");
    };
    setProgress(0);
    xhr.send(file);
  }

  const uploading = progress !== null;

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
    >
      <h2 className="text-base font-semibold">Upload a call recording</h2>
      <div className="mt-4 grid gap-4 md:grid-cols-[2fr_1fr_1fr_auto] md:items-end">
        <label className="block text-sm">
          <span className="text-gray-700">Recording</span>
          <input
            name="file"
            type="file"
            accept="audio/*,video/mp4,.m4a,.mp3,.wav,.ogg,.opus,.webm,.flac,.aac,.wma,.amr,.3gp"
            required
            disabled={uploading}
            className="mt-1 block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-gray-100 file:px-3 file:py-2 file:text-sm file:font-medium hover:file:bg-gray-200"
          />
        </label>
        <label className="block text-sm">
          <span className="text-gray-700">Lead name <span className="text-gray-400">(optional)</span></span>
          <input name="leadName" disabled={uploading} className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2" />
        </label>
        <label className="block text-sm">
          <span className="text-gray-700">Company <span className="text-gray-400">(optional)</span></span>
          <input name="company" disabled={uploading} className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2" />
        </label>
        <button
          disabled={uploading}
          className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {uploading ? `Uploading ${progress}%` : "Upload"}
        </button>
      </div>
      <p className="mt-2 text-xs text-gray-500">
        Up to {maxMb} MB. If you leave the lead name or company blank, they're filled in from the call.
      </p>
      {uploading && (
        <div className="mt-3 h-1.5 overflow-hidden rounded bg-gray-100">
          <div className="h-full bg-brand transition-all" style={{ width: `${progress}%` }} />
        </div>
      )}
      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      {done && <p className="mt-3 text-sm text-green-700">{done}</p>}
    </form>
  );
}
