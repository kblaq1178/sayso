import { notFound } from "next/navigation";
import { RunView } from "@/components/RunView";
import { SignedOut } from "@/components/SignedOut";
import { getRun } from "@/lib/store";
import { requirePageViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requirePageViewer();
  if (!viewer) return <SignedOut />;
  const { id } = await params;
  const run = await getRun(id, viewer.sub);
  if (!run) notFound();
  return (
    <main className="shell section reveal">
      <RunView initial={run} />
    </main>
  );
}
