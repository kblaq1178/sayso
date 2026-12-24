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
    <main className="shell section reveal">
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

      <div className="bento stagger">
        <div className="card ink span-5">
          <div className="micro">Delivery receipt</div>
          <h2>Receipt</h2>
          <div className="well hash-row" style={{ marginTop: 12 }}>
            <span className="micro">Receipt ID</span>
            <span className="mono">{run.receiptId}</span>
          </div>
          <div className="well hash-row" style={{ marginTop: 8 }}>
            <span className="micro">Run ID</span>
            <span className="mono">{run.id}</span>
          </div>
          <p>
            Original file: <span className="filename">{run.originalFilename}</span>
          </p>
          <div className="well" style={{ marginTop: 8 }}>
            <div className="micro">Original {formatBytes(run.originalBytes)}</div>
          </div>
          {hasCompressedOutput && run.compression?.afterBytes != null ? (
            <div className="well" style={{ marginTop: 8 }}>
              <div className="micro">Compressed {formatBytes(run.compression.afterBytes)}</div>
            </div>
          ) : compressionSkipped ? (
            <p>Vidaio reported the video was already efficient. The original upload is the delivered file.</p>
          ) : (
            <p>Compressed size: UNVERIFIED</p>
          )}
        </div>
        <div className="card span-7">
          <div className="micro">Playback</div>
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
        <div className="micro">Subnet telemetry</div>
        <h2>Per-subnet execution</h2>
        <SubnetExecution rows={run.subnets} />
      </div>
    </main>
  );
}
