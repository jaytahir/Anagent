import { getSupabaseAdmin } from "@/lib/ingest/common";
import { approveSubmission, rejectSubmission } from "./actions";

export const metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

interface Submission {
  id: string;
  submitted_by_type: "human" | "agent";
  payload: { name?: string; homepage_url?: string; interface_type?: string; description?: string };
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

interface IngestionRun {
  id: string;
  source: string;
  started_at: string;
  finished_at: string | null;
  items_found: number;
  items_new: number;
  errors: string[] | null;
}

async function getData() {
  const admin = getSupabaseAdmin();
  const [{ data: submissions }, { data: runs }] = await Promise.all([
    admin
      .from("submissions")
      .select("*")
      .eq("status", "pending")
      .order("created_at", { ascending: true }),
    admin
      .from("ingestion_runs")
      .select("*")
      .order("started_at", { ascending: false })
      .limit(10),
  ]);
  return {
    submissions: (submissions ?? []) as Submission[],
    runs: (runs ?? []) as IngestionRun[],
  };
}

export default async function Admin() {
  const { submissions, runs } = await getData();

  return (
    <div className="max-w-3xl mx-auto px-6 py-14">
      <h1 className="text-2xl font-semibold tracking-tight mb-2">Admin</h1>
      <p className="text-ink-soft mb-10">Review queue and ingestion health.</p>

      <h2 className="font-mono text-xs uppercase tracking-wide text-ink-soft mb-3">
        Pending submissions ({submissions.length})
      </h2>
      {submissions.length === 0 ? (
        <div className="border border-line rounded-lg p-6 text-center text-ink-soft text-sm mb-12">
          Nothing waiting on review.
        </div>
      ) : (
        <ul className="divide-y divide-line border border-line rounded-lg overflow-hidden mb-12">
          {submissions.map((s) => (
            <li key={s.id} className="p-5">
              <div className="flex items-center gap-2 mb-1">
                <span className="font-medium">{s.payload.name ?? "(no name)"}</span>
                <span className="font-mono text-[10px] uppercase tracking-wide bg-accent-soft text-accent-ink px-2 py-0.5 rounded-full">
                  {s.submitted_by_type}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wide text-ink-soft">
                  {s.payload.interface_type ?? "?"}
                </span>
              </div>
              <p className="text-sm text-ink-soft mb-1">{s.payload.description}</p>
              <a
                href={s.payload.homepage_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-mono text-accent-ink underline decoration-line hover:decoration-current break-all"
              >
                {s.payload.homepage_url}
              </a>
              <div className="flex gap-2 mt-3">
                <form action={approveSubmission.bind(null, s.id)}>
                  <button className="text-xs font-mono uppercase tracking-wide bg-ink text-paper rounded px-3 py-1.5 hover:opacity-90">
                    Approve
                  </button>
                </form>
                <form action={rejectSubmission.bind(null, s.id)}>
                  <button className="text-xs font-mono uppercase tracking-wide border border-line rounded px-3 py-1.5 hover:border-ink">
                    Reject
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2 className="font-mono text-xs uppercase tracking-wide text-ink-soft mb-3">
        Recent ingestion runs
      </h2>
      <div className="table-scroll border border-line rounded-lg overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line">
              <th className="text-left font-mono text-[10px] uppercase tracking-wide text-ink-soft px-4 py-2">Source</th>
              <th className="text-left font-mono text-[10px] uppercase tracking-wide text-ink-soft px-4 py-2">Started</th>
              <th className="text-left font-mono text-[10px] uppercase tracking-wide text-ink-soft px-4 py-2">Found</th>
              <th className="text-left font-mono text-[10px] uppercase tracking-wide text-ink-soft px-4 py-2">New</th>
              <th className="text-left font-mono text-[10px] uppercase tracking-wide text-ink-soft px-4 py-2">Errors</th>
            </tr>
          </thead>
          <tbody>
            {runs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-ink-soft text-sm">
                  No ingestion runs yet — the daily cron hasn&apos;t fired.
                </td>
              </tr>
            ) : (
              runs.map((r) => (
                <tr key={r.id} className="border-b border-line last:border-b-0">
                  <td className="px-4 py-2 font-mono text-xs">{r.source}</td>
                  <td className="px-4 py-2 text-xs text-ink-soft">
                    {new Date(r.started_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-2 text-xs tabular-nums">{r.items_found}</td>
                  <td className="px-4 py-2 text-xs tabular-nums">{r.items_new}</td>
                  <td className="px-4 py-2 text-xs text-amber">{r.errors?.length ?? 0}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
