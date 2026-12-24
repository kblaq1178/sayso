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
      <section className="hero reveal">
        <div className="card ink">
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
          <div className="micro">Live path</div>
          <h2>Three-subnet check</h2>
          <p className="muted">Checkpoint 2 uses these three services. Later stages can slot in after them.</p>
          <div className="stagger" style={{ display: "grid", gap: 10, marginTop: 16 }}>
            <div className="well">
              <div className="micro">Vidaio · SN85</div>
              <p className="muted">Timed transcription, speaker labels when available, and compression.</p>
            </div>
            <div className="well">
              <div className="micro">Kitani · SN132</div>
              <p className="muted">Reads the timestamped transcript against the brief and returns structured JSON.</p>
            </div>
            <div className="well">
              <div className="micro">Hippius · SN75</div>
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
        <div className="grid-2 stagger">
          {briefs.map((brief) => (
            <Link key={brief.id} href={`/briefs/${brief.id}`} className="card">
              <div className="micro">{brief.brand} · {brief.platform}</div>
              <div className="row">
                <strong>{brief.title}</strong>
                {brief.sample ? <StatusPill value="sample" /> : null}
              </div>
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
          <div className="grid-2 stagger">
            {runs.map((run) => (
              <Link key={run.id} href={`/runs/${run.id}`} className="card">
                <div className="micro">{run.briefTitle}</div>
                <div className="row">
                  <strong className="filename" style={{ flex: "1 1 12rem" }}>{run.originalFilename}</strong>
                  <StatusPill value={run.status} />
                  {run.scorecard?.overall ? <StatusPill value={run.scorecard.overall} /> : null}
                </div>
                <div className="well" style={{ marginTop: 12 }}>
                  <div className="micro">{formatBytes(run.originalBytes)} · {new Date(run.createdAt).toLocaleString()}</div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
