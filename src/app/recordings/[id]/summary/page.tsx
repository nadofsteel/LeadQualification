import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/AutoRefresh";
import { RecordingHeader } from "@/components/RecordingHeader";
import { suggestionText } from "@/lib/format";
import { getRecording, isProcessing, isStale, parseSummary } from "@/lib/recordings";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function SummaryPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const rec = getRecording((await params).id);
  if (!rec) notFound();
  const s = parseSummary(rec);

  return (
    <div className="space-y-4">
      <AutoRefresh active={!s && isProcessing(rec) && !isStale(rec)} />
      <RecordingHeader rec={rec} user={user} active="summary" />
      {!s ? (
        <div className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500 shadow-sm">
          The summary isn&apos;t ready yet.
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Card title="Summary">
              <p className="whitespace-pre-line leading-relaxed text-gray-800">{s.summary}</p>
            </Card>
            <Card title="Proposed action points">
              {s.action_items.length === 0 ? (
                <p className="text-sm text-gray-500">No action points were identified.</p>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {s.action_items.map((a, i) => (
                    <li key={i} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5">
                      <span className="text-gray-900">☐ {a.action}</span>
                      <span className="text-xs text-gray-500">
                        {a.owner}
                        {a.due && <> · {a.due}</>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title="Key points">
              <List items={s.key_points} />
            </Card>
            <div className="grid gap-4 md:grid-cols-2">
              <Card title="Customer needs">
                <List items={s.customer_needs} />
              </Card>
              <Card title="Objections & concerns">
                <List items={s.objections_or_concerns} />
              </Card>
            </div>
          </div>
          <div className="space-y-4">
            <Card title="Lead details">
              <dl className="space-y-2 text-sm">
                <Detail label="Contact" value={s.customer_name} />
                <Detail label="Company" value={s.company} />
                <Detail label="Contact details" value={s.contact_details} />
                <Detail label="Budget" value={s.budget} />
                <Detail label="Timeline" value={s.timeline} />
                <Detail label="Decision maker" value={s.decision_maker} />
              </dl>
            </Card>
            <Card title="AI qualification suggestion">
              <p className="text-sm text-gray-800">{suggestionText(s)}</p>
              <p className="mt-2 text-xs text-gray-500">
                A suggestion only. The rep records the final decision using the qualification control above.
              </p>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">{title}</h2>
      {children}
    </section>
  );
}

function List({ items }: { items: string[] }) {
  if (items.length === 0) return <p className="text-sm text-gray-500">None mentioned.</p>;
  return (
    <ul className="list-disc space-y-1 pl-5 text-gray-800">
      {items.map((t, i) => (
        <li key={i}>{t}</li>
      ))}
    </ul>
  );
}

function Detail({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-xs text-gray-500">{label}</dt>
      <dd className="text-gray-900">{value || <span className="text-gray-400">Not mentioned</span>}</dd>
    </div>
  );
}
