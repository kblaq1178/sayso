import { BriefEditor } from "@/components/BriefEditor";
import { SignedOut } from "@/components/SignedOut";
import { requirePageViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export default async function NewBriefPage() {
  const viewer = await requirePageViewer();
  if (!viewer) return <SignedOut />;
  return (
    <main className="shell section reveal">
      <div className="kicker">Campaigns</div>
      <h1 style={{ fontSize: 42, marginBottom: 18 }}>New brief</h1>
      <div className="stagger">
        <BriefEditor />
      </div>
    </main>
  );
}
