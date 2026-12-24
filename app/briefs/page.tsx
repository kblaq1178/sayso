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
    <main className="shell section reveal">
      <div className="section-head">
        <div>
          <div className="kicker">Campaigns</div>
          <h1 style={{ fontSize: 42 }}>Briefs</h1>
        </div>
        <Link className="btn" href="/briefs/new">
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
            <div className="well" style={{ marginTop: 12 }}>
              <div className="micro">{brief.talkingPoints.length} talking points · promo {brief.promoCode || "none"}</div>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
