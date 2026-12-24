"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CampaignBrief } from "@/lib/types";

export function NewRunForm({ briefs }: { briefs: CampaignBrief[] }) {
  const router = useRouter();
  const [briefId, setBriefId] = useState(briefs[0]?.id ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!file) {
      setError("Choose a video first.");
      return;
    }
    setBusy(true);
    setError(null);
    const body = new FormData();
    body.set("briefId", briefId);
    body.set("video", file);
    const response = await fetch("/api/runs", { method: "POST", body });
    const json = (await response.json()) as { id?: string; error?: string };
    setBusy(false);
    if (!response.ok || !json.id) {
      setError(json.error || "Could not start the check.");
      return;
    }
    router.push(`/runs/${json.id}`);
  }

  return (
    <form className="card form" onSubmit={onSubmit}>
      <div className="micro">Delivery check</div>
      <label>
        Campaign brief
        <select value={briefId} onChange={(e) => setBriefId(e.target.value)} required>
          {briefs.map((brief) => (
            <option key={brief.id} value={brief.id}>
              {brief.title}
            </option>
          ))}
        </select>
      </label>
      <label className="drop">
        Raw talking-head video
        <input
          type="file"
          accept="video/mp4,video/quicktime,video/webm,video/x-matroska,.mp4,.mov,.webm,.mkv"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <div className="muted">{file ? `${file.name} · ${(file.size / (1024 * 1024)).toFixed(2)} MB` : "MP4, MOV, WebM, or MKV up to 80 MB"}</div>
      </label>
      {error ? <p className="pill fail">{error}</p> : null}
      <button className="btn" type="submit" disabled={busy || !briefs.length}>
        {busy ? "Uploading…" : "Run delivery check"}
      </button>
    </form>
  );
}
