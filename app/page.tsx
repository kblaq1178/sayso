import Link from "next/link";
import { ConfigBanner } from "@/components/ConfigBanner";
import { StatusPill } from "@/components/StatusPill";
import { SignedOut } from "@/components/SignedOut";
import { listBriefs, listRuns } from "@/lib/store";
import { formatBytes } from "@/lib/time";
import { requirePageViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const viewer = await requirePageViewer();
  if (!viewer) return <SignedOut />;
  const [briefs, runs] = await Promise.all([listBriefs(viewer.sub), listRuns(viewer.sub)]);
  return (
    <main className="shell">
      <section className="hero">
        <div>
          <div className="kicker">Bittensor subnet flow</div>
          <h1>Say the brief. Then prove it.</h1>
          <p className="lede">
            A brand writes the talking points, promo code, disclosures, and banned claims. A creator
            uploads the raw talking-head. Sayso checks the cut and returns a delivery receipt.
          </p>
          <div className="row" style={{ marginTop: 22 }}>
            <Link className="btn" href="/runs/new">
              Check a video
            </Link>
            <Link className="btn-ghost" href="/briefs">
              Edit briefs
            </Link>
          </div>
          <ConfigBanner />
        </div>
        <aside className="hero-card">
          <h2>Live three-subnet path</h2>
          <p className="muted">Checkpoint 2 uses these three services. Later stages can slot in after them.</p>
          <div style={{ display: "grid", gap: 14, marginTop: 16 }}>
            <div>
              <strong>Vidaio · SN85</strong>
              <p className="muted">Timed transcription, speaker labels when available, and compression.</p>
            </div>
            <div>
              <strong>Kitani · SN132</strong>
              <p className="muted">Reads the timestamped transcript against the brief and returns structured JSON.</p>
            </div>
            <div>
              <strong>Hippius · SN75</strong>
              <p className="muted">Stores the compressed video, SRT, and receipt. Playback uses a presigned link.</p>
            </div>
          </div>
        </aside>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Campaign briefs</h2>
          <Link href="/briefs/new" className="btn-ghost">
            New brief
          </Link>
        </div>
        <div className="grid-2">
          {briefs.map((brief) => (
            <Link key={brief.id} href={`/briefs/${brief.id}`} className="card">
              <div className="row">
                <strong>{brief.title}</strong>
                {brief.sample ? <StatusPill value="sample" /> : null}
              </div>
              <p>
                {brief.brand} · {brief.platform}
              </p>
              <p>{brief.summary}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Recent checks</h2>
        </div>
        {runs.length === 0 ? (
          <div className="card empty">No videos checked yet. Start with a sample brief and a short talking-head.</div>
        ) : (
          <div className="card table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Brief</th>
                  <th>File</th>
                  <th>Status</th>
                  <th>Score</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.id}>
                    <td>{run.briefTitle}</td>
                    <td>
                      <span className="filename">{run.originalFilename}</span>
                      <div className="muted">{formatBytes(run.originalBytes)}</div>
                    </td>
                    <td>
                      <StatusPill value={run.status} />
                    </td>
                    <td>
                      {run.scorecard?.overall ? <StatusPill value={run.scorecard.overall} /> : "—"}
                    </td>
                    <td>
                      <Link href={`/runs/${run.id}`}>Open</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
