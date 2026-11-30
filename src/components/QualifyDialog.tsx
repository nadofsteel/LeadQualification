"use client";

import { useRef, useState, useTransition } from "react";
import { setQualification } from "@/app/actions";
import { QUALIFICATION_LABELS, REASONS, type Qualification } from "@/lib/reasons";

type Props = {
  id: string;
  leadLabel: string;
  qualification: Qualification;
  reason: string;
  notes: string;
  suggestion?: string | null;
  buttonLabel?: string;
};

export function QualifyDialog(props: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState<Qualification>(props.qualification);
  const [reason, setReason] = useState(props.reason);
  const [notes, setNotes] = useState(props.notes);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function open() {
    setStatus(props.qualification);
    setReason(props.reason);
    setNotes(props.notes);
    setError(null);
    dialogRef.current?.showModal();
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await setQualification(props.id, status, reason, notes);
      if (res.ok) dialogRef.current?.close();
      else setError(res.error);
    });
  }

  const reasons = status === "pending" ? [] : REASONS[status];

  return (
    <>
      <button
        type="button"
        onClick={open}
        className="whitespace-nowrap rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
      >
        {props.buttonLabel ?? (props.qualification === "pending" ? "Qualify…" : "Change…")}
      </button>
      <dialog ref={dialogRef} className="m-auto w-full max-w-md rounded-xl p-0 shadow-xl">
        <form onSubmit={save} className="space-y-4 p-6">
          <div>
            <h3 className="text-lg font-semibold">Qualify lead</h3>
            <p className="text-sm text-gray-600">{props.leadLabel}</p>
          </div>
          {props.suggestion && (
            <p className="rounded-md bg-blue-50 p-3 text-xs text-blue-900">
              <span className="font-medium">AI suggestion:</span> {props.suggestion}
            </p>
          )}
          <fieldset className="flex gap-2">
            {(["qualified", "disqualified", "pending"] as const).map((q) => (
              <label
                key={q}
                className={`flex-1 cursor-pointer rounded-md border px-3 py-2 text-center text-sm ${
                  status === q
                    ? q === "qualified"
                      ? "border-green-600 bg-green-50 text-green-800"
                      : q === "disqualified"
                        ? "border-red-600 bg-red-50 text-red-800"
                        : "border-gray-600 bg-gray-50"
                    : "border-gray-300"
                }`}
              >
                <input
                  type="radio"
                  name="status"
                  value={q}
                  checked={status === q}
                  onChange={() => {
                    setStatus(q);
                    setReason("");
                  }}
                  className="sr-only"
                />
                {QUALIFICATION_LABELS[q]}
              </label>
            ))}
          </fieldset>
          {status !== "pending" && (
            <label className="block text-sm">
              <span className="text-gray-700">Reason</span>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2"
              >
                <option value="" disabled>
                  Choose a reason…
                </option>
                {reasons.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
          )}
          <label className="block text-sm">
            <span className="text-gray-700">
              Notes {reason === "Other" ? "(required)" : <span className="text-gray-400">(optional)</span>}
            </span>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              required={reason === "Other"}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2"
            />
          </label>
          {error && <p className="text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="rounded-md border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              disabled={pending}
              className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-60"
            >
              {pending ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
