"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CampaignBrief } from "@/lib/types";

function lines(value: string): string[] {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export function BriefEditor({ brief }: { brief?: CampaignBrief }) {
  const router = useRouter();
  const [title, setTitle] = useState(brief?.title ?? "");
  const [brand, setBrand] = useState(brief?.brand ?? "");
  const [platform, setPlatform] = useState(brief?.platform ?? "YouTube");
  const [summary, setSummary] = useState(brief?.summary ?? "");
  const [talkingPoints, setTalkingPoints] = useState(
    brief?.talkingPoints.map((item) => item.text).join("\n") ?? "",
  );
  const [promoCode, setPromoCode] = useState(brief?.promoCode ?? "");
  const [disclosures, setDisclosures] = useState(
    brief?.disclosures.map((item) => item.text).join("\n") ?? "#ad",
  );
  const [bannedClaims, setBannedClaims] = useState(brief?.bannedClaims.join("\n") ?? "guaranteed returns");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const payload = {
      title,
      brand,
      platform,
      summary,
      talkingPoints: lines(talkingPoints),
      promoCode,
      disclosures: lines(disclosures),
      bannedClaims: lines(bannedClaims),
    };
    const response = await fetch(brief ? `/api/briefs/${brief.id}` : "/api/briefs", {
      method: brief ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setSaving(false);
    if (!response.ok) {
      const json = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(json?.error || "Could not save the brief.");
      return;
    }
    const saved = (await response.json()) as CampaignBrief;
    router.push(`/briefs/${saved.id}`);
    router.refresh();
  }

  return (
    <form className="card form" onSubmit={onSubmit}>
      <div className="micro">Campaign brief</div>
      <label>
        Title
        <input value={title} onChange={(e) => setTitle(e.target.value)} required />
      </label>
      <div className="grid-2">
        <label>
          Brand
          <input value={brand} onChange={(e) => setBrand(e.target.value)} required />
        </label>
        <label>
          Target platform
          <input value={platform} onChange={(e) => setPlatform(e.target.value)} required />
        </label>
      </div>
      <label>
        Summary
        <textarea value={summary} onChange={(e) => setSummary(e.target.value)} />
      </label>
      <label>
        Required talking points, one per line
        <textarea value={talkingPoints} onChange={(e) => setTalkingPoints(e.target.value)} required />
      </label>
      <label>
        Promo code
        <input value={promoCode} onChange={(e) => setPromoCode(e.target.value)} />
      </label>
      <label>
        Required disclosures, one per line
        <textarea value={disclosures} onChange={(e) => setDisclosures(e.target.value)} />
      </label>
      <label>
        Banned or risky claims, one per line
        <textarea value={bannedClaims} onChange={(e) => setBannedClaims(e.target.value)} />
      </label>
      {error ? <p className="pill fail">{error}</p> : null}
      <div className="row">
        <button className="btn" type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save brief"}
        </button>
      </div>
    </form>
  );
}
