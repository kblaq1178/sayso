import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusPill } from "@/components/StatusPill";
import { SignedOut } from "@/components/SignedOut";
import { SubnetExecution } from "@/components/SubnetExecution";
import { compressedOutputExists, compressionWasSkipped } from "@/lib/compression";
import { getRun } from "@/lib/store";
import { formatBytes } from "@/lib/time";
import { requirePageViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requirePageViewer();
  if (!viewer) return <SignedOut />;
  const { id } = await params;
  const run = await getRun(id, viewer.sub);
  if (!run) notFound();
  const compressed = run.media.find((item) => item.kind === "compressed");
  const hasCompressedOutput = compressedOutputExists(run);
  const compressionSkipped = compressionWasSkipped(run);

  return (
    <main className="shell section">
      <div className="kicker">Delivery receipt</div>
      <h1 style={{ fontSize: 44 }}>{run.briefTitle}</h1>
      <p className="lede">
        This page records what each subnet actually did for this video. It is a delivery receipt, not a
        claim that the files cannot change later.
      </p>
      <div className="row" style={{ margin: "16px 0 22px" }}>
        <StatusPill value={run.status} />
        {run.scorecard ? <StatusPill value={run.scorecard.overall} /> : <StatusPill value="unverified" />}
        <Link className="btn-ghost" href={`/runs/${run.id}`}>
          Back to the check
        </Link>
        <a className="btn-ghost" href={`/api/media/${run.id}/receipt?download=1`}>
          Download JSON
        </a>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2>Receipt</h2>
          <p>Receipt ID: <span className="mono">{run.receiptId}</span></p>
          <p>Run ID: <span className="mono">{run.id}</span></p>
          <p>
            Original file: <span className="filename">{run.originalFilename}</span>
          </p>
          <p>Original size: {formatBytes(run.originalBytes)}</p>
          {hasCompressedOutput && run.compression?.afterBytes != null ? (
            <p>Compressed size: {formatBytes(run.compression.afterBytes)}</p>
          ) : compressionSkipped ? (
            <p>Vidaio reported the video was already efficient. The original upload is the delivered file.</p>
          ) : (
            <p>Compressed size: UNVERIFIED</p>
          )}
        </div>
        <div className="card">
          <h2>Playback</h2>
          {compressed ? (
            <>
              <video className="player" src={`/api/media/${run.id}/compressed/play`} controls />
              <p className="muted">
                {compressed.hippiusKey
                  ? "Playing through a time-limited Hippius presigned URL."
                  : "Playing from Sayso storage because Hippius was not used for this run."}
              </p>
            </>
          ) : (
            <>
              <video className="player" src={`/api/media/${run.id}/original`} controls />
              <p className="muted">
                {compressionSkipped
                  ? "Vidaio reported the video was already efficient, so this receipt plays the original upload."
                  : "Compression is UNVERIFIED, so this receipt plays the original upload."}
              </p>
            </>
          )}
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>Per-subnet execution</h2>
        <SubnetExecution rows={run.subnets} />
      </div>
    </main>
  );
}
