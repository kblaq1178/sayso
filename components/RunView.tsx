"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { StatusPill } from "@/components/StatusPill";
import { SubnetExecution } from "@/components/SubnetExecution";
import { compressedOutputExists, compressionWasSkipped } from "@/lib/compression";
import { formatBytes, formatTimestamp } from "@/lib/time";
import type { RunRecord } from "@/lib/types";

export function RunView({ initial }: { initial: RunRecord }) {
  const [run, setRun] = useState(initial);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (run.status === "completed" || run.status === "failed") return;
    const timer = setInterval(async () => {
      const response = await fetch(`/api/runs/${run.id}`, { cache: "no-store" });
      if (response.ok) setRun((await response.json()) as RunRecord);
    }, 2000);
    return () => clearInterval(timer);
  }, [run.id, run.status]);

  const compressed = run.media.find((item) => item.kind === "compressed");
  const srt = run.media.find((item) => item.kind === "srt");
  const playSrc = compressed
    ? `/api/media/${run.id}/compressed/play`
    : `/api/media/${run.id}/original`;

  const seek = (stamp: string | null) => {
    if (!stamp || !videoRef.current) return;
    const [mm, ss] = stamp.split(":").map(Number);
    if (!Number.isFinite(mm) || !Number.isFinite(ss)) return;
    videoRef.current.currentTime = mm * 60 + ss;
    void videoRef.current.play();
  };

  const score = run.scorecard;
  const before = run.compression?.beforeBytes ?? run.originalBytes;
  const after = run.compression?.afterBytes ?? null;
  const hasCompressedOutput = compressedOutputExists(run);
  const compressionSkipped = compressionWasSkipped(run);

  const hashRows = useMemo(() => run.subnets, [run.subnets]);

  return (
    <div className="stagger" style={{ display: "grid", gap: 18, minWidth: 0 }}>
      <div className="card ink">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div className="run-title">
            <div className="kicker">{run.briefTitle}</div>
            <h1 className="filename" style={{ fontSize: 40 }}>{run.originalFilename}</h1>
            <p className="muted">{run.message}</p>
            {run.status === "queued" || run.status === "running" ? (
              <div className="progress" aria-hidden="true">
                <span />
              </div>
            ) : null}
          </div>
          <div className="row">
            <StatusPill value={run.status} />
            {score ? <StatusPill value={score.overall} /> : null}
          </div>
        </div>
        <video ref={videoRef} className="player" src={playSrc} controls />
        <div className="row" style={{ marginTop: 12 }}>
          {compressed ? (
            <a className="btn" href={`/api/media/${run.id}/compressed?download=1`}>
              Download compressed video
            </a>
          ) : (
            <a className="btn" href={`/api/media/${run.id}/original?download=1`}>
              Download original video
            </a>
          )}
          {srt ? (
            <a className="btn-ghost" href={`/api/media/${run.id}/srt?download=1`}>
              Download SRT
            </a>
          ) : (
            <span className="muted">SRT appears only after a verified transcription.</span>
          )}
          <Link className="btn-ghost" href={`/receipts/${run.id}`}>
            Open delivery receipt
          </Link>
        </div>
      </div>

      <div className="bento">
        <div className="card span-7">
          <div className="micro">Vidaio · SN85</div>
          <h2>File size</h2>
          <div className="well" style={{ marginTop: 12 }}>
            <div className="micro">Before {formatBytes(before)}</div>
          </div>
          {hasCompressedOutput && after != null ? (
            <div className="well" style={{ marginTop: 8 }}>
              <div className="micro">After {formatBytes(after)}</div>
            </div>
          ) : compressionSkipped ? (
            <p>Vidaio reported the video was already efficient. The original upload is the delivered file.</p>
          ) : (
            <p>Compression not verified. No compressed file was produced.</p>
          )}
        </div>
        <div className="card ink span-5">
          <div className="micro">Verdict</div>
          <h2>Compliance</h2>
          {score ? (
            <>
              <p>
                {score.overall === "unverified"
                  ? `${score.requiredTotal} required items left UNVERIFIED`
                  : `${score.requiredPassed}/${score.requiredTotal} required items · ${score.scorePercent}%`}
              </p>
              <StatusPill value={score.overall} />
            </>
          ) : (
            <p className="muted">Waiting for the check to finish.</p>
          )}
        </div>
      </div>

      <div className="card">
        <div className="micro">Vidaio · SN85</div>
        <h2>Transcript</h2>
        {run.transcript ? (
          <div className="transcript well">
            {run.transcript.segments.map((segment, index) => (
              <div className="line" key={`${segment.start}-${index}`}>
                <button className="micro" type="button" onClick={() => seek(formatTimestamp(segment.start))}>
                  {formatTimestamp(segment.start)}
                </button>
                <div>
                  {segment.speaker ? <span className="muted">{segment.speaker} · </span> : null}
                  {segment.text}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">
            No transcript yet. If Vidaio is not configured or the call failed, this stays empty and the
            receipt marks transcription UNVERIFIED.
          </p>
        )}
      </div>

      <div className="card">
        <div className="micro">Kitani · SN132</div>
        <h2>Brief scorecard</h2>
        {score ? (
          score.items.map((item) => (
            <div className="score-item" key={item.id}>
              <div className="row">
                <StatusPill value={item.status} />
                <strong>{item.label}</strong>
                {item.timestamp ? (
                  <button className="btn-ghost micro" type="button" onClick={() => seek(item.timestamp)}>
                    {item.timestamp}
                  </button>
                ) : null}
              </div>
              {item.quote ? <p>“{item.quote}”</p> : null}
              <p className="muted">{item.reason}</p>
            </div>
          ))
        ) : (
          <p className="muted">Scorecard is written when the run finishes.</p>
        )}
      </div>

      <div className="card">
        <div className="micro">Kitani · SN132</div>
        <h2>Flagged claims</h2>
        {score?.prohibited.length ? (
          score.prohibited.map((item) => (
            <div className="score-item" key={item.id}>
              <div className="row">
                <StatusPill value="fail" />
                <strong>{item.label}</strong>
                {item.timestamp ? (
                  <button className="btn-ghost micro" type="button" onClick={() => seek(item.timestamp)}>
                    {item.timestamp}
                  </button>
                ) : null}
              </div>
              {item.quote ? <p>“{item.quote}”</p> : null}
              {item.suggestedRewrite ? <p>Suggested rewrite: {item.suggestedRewrite}</p> : null}
              <p className="muted">
                {item.source === "local" ? "Local transcript scan · " : "Kitani · "}
                {item.reason}
              </p>
            </div>
          ))
        ) : (
          <p className="muted">
            {score ? "No banned claims were recorded." : "Flags appear after the check finishes."}
          </p>
        )}
      </div>

      <div className="card">
        <div className="micro">Subnet telemetry</div>
        <h2>Subnet execution</h2>
        <SubnetExecution rows={hashRows} />
      </div>
    </div>
  );
}
