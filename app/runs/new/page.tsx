import { ConfigBanner } from "@/components/ConfigBanner";
import { NewRunForm } from "@/components/NewRunForm";
import { SignedOut } from "@/components/SignedOut";
import { listBriefs } from "@/lib/store";
import { requirePageViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export default async function NewRunPage() {
  const viewer = await requirePageViewer();
  if (!viewer) return <SignedOut />;
  const briefs = await listBriefs(viewer.sub);
  return (
    <main className="shell section reveal">
      <div className="kicker">Delivery check</div>
      <h1 style={{ fontSize: 42, marginBottom: 12 }}>Upload the cut</h1>
      <p className="lede">Pick a brief, upload the raw talking-head, and Sayso will return a delivery receipt.</p>
      <ConfigBanner />
      <div className="stagger" style={{ marginTop: 18 }}>
        <NewRunForm briefs={briefs} />
      </div>
    </main>
  );
}
