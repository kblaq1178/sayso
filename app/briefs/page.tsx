import Link from "next/link";
import { StatusPill } from "@/components/StatusPill";
import { SignedOut } from "@/components/SignedOut";
import { listBriefs } from "@/lib/store";
import { requirePageViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export default async function BriefsPage() {
  const viewer = await requirePageViewer();
  if (!viewer) return <SignedOut />;
  const briefs = await listBriefs(viewer.sub);
  return (
    <main className="shell section">
      <div className="section-head">
        <div>
          <div className="kicker">Campaigns</div>
          <h1 style={{ fontSize: 42 }}>Briefs</h1>
        </div>
        <Link className="btn" href="/briefs/new">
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
            <p>{brief.talkingPoints.length} talking points · promo {brief.promoCode || "none"}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
