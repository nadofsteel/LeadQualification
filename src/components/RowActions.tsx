"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { removeRecording, retryProcessing, setLeadDetails } from "@/app/actions";

type Props = {
  id: string;
  leadName: string;
  company: string;
  filename: string;
  canRetry: boolean;
  retryLabel?: string;
  afterDelete?: string;
};

export function RowActions(props: Props) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(fn: () => Promise<{ ok: boolean; error?: string }>, onOk?: () => void) {
    setError(null);
    startTransition(async () => {
      const res = await fn();
      if (res.ok) onOk?.();
      else setError(res.error ?? "Something went wrong.");
    });
  }

  const linkBtn = "text-xs font-medium text-gray-600 hover:text-gray-900 disabled:opacity-50";

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <button type="button" className={linkBtn} onClick={() => dialogRef.current?.showModal()}>
        Edit
      </button>
      {props.canRetry && (
        <button
          type="button"
          disabled={pending}
          className={linkBtn}
          onClick={() => run(() => retryProcessing(props.id), () => router.refresh())}
        >
          {props.retryLabel ?? "Retry"}
        </button>
      )}
      <button
        type="button"
        disabled={pending}
        className="text-xs font-medium text-red-600 hover:text-red-800 disabled:opacity-50"
        onClick={() => {
          if (confirm(`Delete "${props.filename}" and its transcript and summary? This can't be undone.`)) {
            run(
              () => removeRecording(props.id),
              () => (props.afterDelete ? router.push(props.afterDelete) : router.refresh()),
            );
          }
        }}
      >
        Delete
      </button>
      {error && <p className="w-full text-xs text-red-700">{error}</p>}

      <dialog ref={dialogRef} className="m-auto w-full max-w-sm rounded-xl p-0 shadow-xl">
        <form
          className="space-y-4 p-6"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            run(
              () => setLeadDetails(props.id, String(data.get("leadName")), String(data.get("company"))),
              () => dialogRef.current?.close(),
            );
          }}
        >
          <h3 className="text-lg font-semibold">Edit lead details</h3>
          <label className="block text-sm">
            <span className="text-gray-700">Lead name</span>
            <input name="leadName" defaultValue={props.leadName} className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="text-gray-700">Company</span>
            <input name="company" defaultValue={props.company} className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2" />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => dialogRef.current?.close()} className="rounded-md border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50">
              Cancel
            </button>
            <button disabled={pending} className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-60">
              Save
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
