import Link from "next/link";
import { AutoRefresh } from "@/components/AutoRefresh";
import { QualificationBadge, StatusBadge } from "@/components/Badges";
import { QualifyDialog } from "@/components/QualifyDialog";
import { RowActions } from "@/components/RowActions";
import { UploadForm } from "@/components/UploadForm";
import { config } from "@/lib/config";
import { formatDateTime, formatDuration, suggestionText } from "@/lib/format";
import { canEdit } from "@/lib/permissions";
import { isProcessing, isStale, listRecordings, parseSummary } from "@/lib/recordings";
import { QUALIFICATION_LABELS, isQualification } from "@/lib/reasons";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

type SearchParams = { view?: string; q?: string; status?: string };

export default async function HomePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const mine = sp.view === "mine";
  const qualification = isQualification(sp.status) ? sp.status : undefined;
  const search = sp.q?.trim() || undefined;

  const rows = listRecordings({
    ownerEmail: mine ? user.email : undefined,
    qualification,
    search,
  });
  const anyProcessing = rows.some((r) => isProcessing(r) && !isStale(r));

  return (
    <div className="space-y-6">
      <AutoRefresh active={anyProcessing} />
      <UploadForm maxMb={Math.round(config.maxUploadBytes / 1024 / 1024)} />

      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <form className="flex flex-wrap items-end gap-3 border-b border-gray-200 p-4" method="get">
          <div className="flex overflow-hidden rounded-md border border-gray-300 text-sm">
            <FilterLink sp={sp} view={undefined} active={!mine} label="All recordings" />
            <FilterLink sp={sp} view="mine" active={mine} label="My recordings" />
          </div>
          {mine && <input type="hidden" name="view" value="mine" />}
          <select
            name="status"
            defaultValue={qualification ?? ""}
            className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm"
          >
            <option value="">Any status</option>
            {Object.entries(QUALIFICATION_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <input
            name="q"
            defaultValue={search}
            placeholder="Search lead, company, rep…"
            className="min-w-48 flex-1 rounded-md border border-gray-300 px-3 py-1.5 text-sm"
          />
          <button className="rounded-md border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50">
            Filter
          </button>
        </form>

        {rows.length === 0 ? (
          <p className="p-8 text-center text-sm text-gray-500">
            {search || qualification || mine ? "No recordings match these filters." : "No recordings yet. Upload the first one above."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50 text-left text-xs font-medium uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3">Uploaded</th>
                  <th className="px-4 py-3">Rep</th>
                  <th className="px-4 py-3">Lead</th>
                  <th className="px-4 py-3">Recording</th>
                  <th className="px-4 py-3">Transcript</th>
                  <th className="px-4 py-3">Summary &amp; actions</th>
                  <th className="px-4 py-3">Qualification</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3"><span className="sr-only">Manage</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rows.map((r) => {
                  const editable = canEdit(user, r);
                  const stale = isStale(r);
                  const summary = parseSummary(r);
                  const leadLabel = [r.lead_name, r.company].filter(Boolean).join(" · ") || r.original_filename;
                  return (
                    <tr key={r.id} className="align-top">
                      <td className="whitespace-nowrap px-4 py-3 text-gray-600">{formatDateTime(r.created_at)}</td>
                      <td className="whitespace-nowrap px-4 py-3">{r.owner_name}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-gray-900">{r.lead_name || <span className="text-gray-400">—</span>}</div>
                        {r.company && <div className="text-gray-500">{r.company}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <a
                          href={`/api/recordings/${r.id}/audio`}
                          target="_blank"
                          className="block max-w-48 truncate text-brand hover:underline"
                          title={r.original_filename}
                        >
                          {r.original_filename}
                        </a>
                        <div className="mt-0.5 flex gap-2 text-xs text-gray-500">
                          {r.duration_seconds != null && <span>{formatDuration(r.duration_seconds)}</span>}
                          <StatusBadge status={r.status} stale={stale} />
                        </div>
                        {r.status === "failed" && r.error && (
                          <div className="mt-1 max-w-56 text-xs text-red-700" title={r.error}>
                            {r.error.length > 120 ? r.error.slice(0, 120) + "…" : r.error}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {r.transcript_json ? (
                          <Link href={`/recordings/${r.id}/transcript`} className="text-brand hover:underline">
                            View transcript
                          </Link>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {summary ? (
                          <Link href={`/recordings/${r.id}/summary`} className="text-brand hover:underline">
                            View summary
                            <span className="ml-1 text-xs text-gray-500">
                              ({summary.action_items.length} action{summary.action_items.length === 1 ? "" : "s"})
                            </span>
                          </Link>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col items-start gap-1.5">
                          <QualificationBadge value={r.qualification} />
                          {editable && (
                            <QualifyDialog
                              id={r.id}
                              leadLabel={leadLabel}
                              qualification={r.qualification}
                              reason={r.qualification_reason}
                              notes={r.qualification_notes}
                              suggestion={summary ? suggestionText(summary) : null}
                            />
                          )}
                        </div>
                      </td>
                      <td className="max-w-64 px-4 py-3">
                        {r.qualification_reason && <div>{r.qualification_reason}</div>}
                        {r.qualification_notes && (
                          <div className="mt-0.5 line-clamp-3 text-xs text-gray-500" title={r.qualification_notes}>
                            {r.qualification_notes}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {editable && (
                          <RowActions
                            id={r.id}
                            leadName={r.lead_name}
                            company={r.company}
                            filename={r.original_filename}
                            canRetry={r.status === "failed" || stale}
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function FilterLink({
  sp,
  view,
  active,
  label,
}: {
  sp: SearchParams;
  view: string | undefined;
  active: boolean;
  label: string;
}) {
  const qs = new URLSearchParams();
  if (view) qs.set("view", view);
  if (sp.status) qs.set("status", sp.status);
  if (sp.q) qs.set("q", sp.q);
  const href = qs.size ? `/?${qs}` : "/";
  return (
    <Link
      href={href}
      className={`px-3 py-1.5 ${active ? "bg-gray-900 text-white" : "bg-white text-gray-700 hover:bg-gray-50"}`}
    >
      {label}
    </Link>
  );
}
