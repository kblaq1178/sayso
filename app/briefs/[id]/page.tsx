import { notFound } from "next/navigation";
import { BriefEditor } from "@/components/BriefEditor";
import { SignedOut } from "@/components/SignedOut";
import { getBrief } from "@/lib/store";
import { requirePageViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export default async function BriefPage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requirePageViewer();
  if (!viewer) return <SignedOut />;
  const { id } = await params;
  const brief = await getBrief(id, viewer.sub);
  if (!brief) notFound();
  return (
    <main className="shell section reveal">
      <div className="kicker">{brief.brand}</div>
      <h1 style={{ fontSize: 42, marginBottom: 18 }}>{brief.title}</h1>
      <div className="stagger">
        <BriefEditor brief={brief} />
      </div>
    </main>
  );
}
