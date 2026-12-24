import type {
  BriefItem,
  CampaignBrief,
  CheckStatus,
  KitaniComplianceResult,
  KitaniItemResult,
  Scorecard,
  ScorecardItem,
  Transcript,
  TranscriptSegment,
} from "./types";
import { formatTimestamp, parseTimestamp } from "./time";

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9#]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function quoteAppears(haystack: string, quote: string | null | undefined): boolean {
  if (!quote) return false;
  const needle = normalizeText(quote);
  if (needle.length < 2) return false;
  return normalizeText(haystack).includes(needle);
}

export function requiredBriefItems(brief: CampaignBrief): BriefItem[] {
  const items: BriefItem[] = [
    ...brief.talkingPoints.filter((item) => item.required && item.text.trim()),
    ...brief.disclosures.filter((item) => item.required && item.text.trim()),
  ];
  if (brief.promoCode.trim()) {
    items.push({
      id: "promo_code",
      kind: "promo_code",
      text: brief.promoCode.trim(),
      required: true,
    });
  }
  return items;
}

export function findQuoteSegment(
  segments: TranscriptSegment[],
  quote: string | null | undefined,
): TranscriptSegment | null {
  if (!quote) return null;
  const needle = normalizeText(quote);
  if (!needle) return null;
  return segments.find((segment) => normalizeText(segment.text).includes(needle)) ?? null;
}

export function timestampNearSegment(
  timestamp: string | null | undefined,
  segment: TranscriptSegment | null,
  slackSeconds = 2,
): boolean {
  if (!timestamp || !segment) return false;
  const parsed = parseTimestamp(timestamp);
  if (parsed == null) return false;
  return parsed + slackSeconds >= segment.start && parsed - slackSeconds <= segment.end;
}

function localDisclosureHit(transcript: Transcript, disclosure: string): TranscriptSegment | null {
  const needle = normalizeText(disclosure);
  if (!needle) return null;
  return (
    transcript.segments.find((segment) => normalizeText(segment.text).includes(needle)) ??
    (normalizeText(transcript.text).includes(needle)
      ? { start: 0, end: 0, text: disclosure }
      : null)
  );
}

export function scanBannedClaims(brief: CampaignBrief, transcript: Transcript): ScorecardItem[] {
  const flags: ScorecardItem[] = [];
  for (const claim of brief.bannedClaims.map((item) => item.trim()).filter(Boolean)) {
    const needle = normalizeText(claim);
    if (!needle) continue;
    const segment =
      transcript.segments.find((item) => normalizeText(item.text).includes(needle)) ?? null;
    if (!segment && !normalizeText(transcript.text).includes(needle)) continue;
    flags.push({
      id: `local-ban-${normalizeText(claim).replace(/\s+/g, "-")}`,
      kind: "prohibited_claim",
      label: claim,
      required: true,
      status: "fail",
      timestamp: segment ? formatTimestamp(segment.start) : null,
      quote: segment?.text ?? claim,
      reason: "Local transcript scan found this banned or risky phrase.",
      suggestedRewrite: `Remove or rephrase “${claim}” so the video does not make that claim.`,
      source: "local",
    });
  }
  return flags;
}

function unverifiedItem(item: BriefItem, reason: string): ScorecardItem {
  return {
    id: item.id,
    kind: item.kind,
    label: item.text,
    required: item.required,
    status: "unverified",
    timestamp: null,
    quote: null,
    reason,
    source: "none",
  };
}

function matchKitaniItem(
  kitani: KitaniComplianceResult,
  item: BriefItem,
): KitaniItemResult | undefined {
  return (
    kitani.items.find((row) => row.id === item.id) ??
    kitani.items.find(
      (row) => row.kind === item.kind && normalizeText(row.label) === normalizeText(item.text),
    )
  );
}

export function parseKitaniJson(raw: string): KitaniComplianceResult {
  const trimmed = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const parsed = JSON.parse(trimmed) as Partial<KitaniComplianceResult>;
  if (!parsed || !Array.isArray(parsed.items) || !Array.isArray(parsed.prohibited)) {
    throw new Error("Kitani response was not the expected compliance JSON.");
  }
  return {
    items: parsed.items.map((item, index) => ({
      id: String(item?.id ?? `item-${index}`),
      kind: (item?.kind as BriefItem["kind"]) ?? "talking_point",
      label: String(item?.label ?? ""),
      status: item?.status === "pass" ? "pass" : "fail",
      timestamp: item?.timestamp ? String(item.timestamp) : null,
      quote: item?.quote ? String(item.quote) : null,
      reason: String(item?.reason ?? ""),
    })),
    prohibited: parsed.prohibited.map((flag) => ({
      claim: String(flag?.claim ?? ""),
      timestamp: flag?.timestamp ? String(flag.timestamp) : null,
      quote: flag?.quote ? String(flag.quote) : null,
      suggestedRewrite: String(flag?.suggestedRewrite ?? ""),
    })),
  };
}

export function scoreBrief(options: {
  brief: CampaignBrief;
  transcript: Transcript | null;
  kitani: KitaniComplianceResult | null;
  kitaniConfigured: boolean;
  kitaniError?: string | null;
}): Scorecard {
  const { brief, transcript, kitani, kitaniConfigured, kitaniError } = options;
  const required = requiredBriefItems(brief);
  const notes: string[] = [];

  if (!transcript) {
    return {
      overall: "unverified",
      scorePercent: null,
      requiredPassed: 0,
      requiredTotal: required.length,
      items: required.map((item) =>
        unverifiedItem(item, "No verified transcript is available, so this item was not checked."),
      ),
      prohibited: [],
      notes: ["Compliance stays UNVERIFIED until a real transcript is available."],
    };
  }

  const localFlags = scanBannedClaims(brief, transcript);

  if (!kitaniConfigured || !kitani) {
    const reason = !kitaniConfigured
      ? "Kitani is not configured, so this item is UNVERIFIED."
      : kitaniError || "Kitani did not return a usable compliance result.";
    notes.push(reason);
    if (localFlags.length) {
      notes.push("A local transcript scan flagged banned phrases. That scan is not a Kitani result.");
    }
    return {
      overall: "unverified",
      scorePercent: null,
      requiredPassed: 0,
      requiredTotal: required.length,
      items: required.map((item) => unverifiedItem(item, reason)),
      prohibited: localFlags,
      notes,
    };
  }

  const items: ScorecardItem[] = required.map((item) => {
    const hit = matchKitaniItem(kitani, item);
    if (!hit) {
      return {
        id: item.id,
        kind: item.kind,
        label: item.text,
        required: true,
        status: "fail",
        timestamp: null,
        quote: null,
        reason: "Kitani did not return a result for this brief item.",
        source: "kitani",
      };
    }

    if (hit.status === "pass") {
      const quoteOk = quoteAppears(transcript.text, hit.quote);
      const segment = findQuoteSegment(transcript.segments, hit.quote);
      if (!quoteOk) {
        return {
          id: item.id,
          kind: item.kind,
          label: item.text,
          required: true,
          status: "fail",
          timestamp: hit.timestamp,
          quote: hit.quote,
          reason: "Kitani marked this pass, but the quoted line is not in the transcript.",
          source: "kitani",
        };
      }
      const timestamp =
        hit.timestamp && parseTimestamp(hit.timestamp)
          ? hit.timestamp
          : segment
            ? formatTimestamp(segment.start)
            : hit.timestamp;
      if (hit.timestamp && segment && !timestampNearSegment(hit.timestamp, segment)) {
        notes.push(
          `${item.text}: Kitani timestamp ${hit.timestamp} did not line up with the quoted transcript segment.`,
        );
      }
      return {
        id: item.id,
        kind: item.kind,
        label: item.text,
        required: true,
        status: "pass",
        timestamp,
        quote: hit.quote,
        reason: hit.reason || "Found in the transcript.",
        source: "kitani",
      };
    }

    const localHit =
      item.kind === "disclosure" || item.kind === "promo_code"
        ? localDisclosureHit(transcript, item.text)
        : findQuoteSegment(transcript.segments, item.text);
    return {
      id: item.id,
      kind: item.kind,
      label: item.text,
      required: true,
      status: "fail",
      timestamp: hit.timestamp ?? (localHit ? formatTimestamp(localHit.start) : null),
      quote: hit.quote,
      reason: hit.reason || "Required brief item was not found.",
      source: "kitani",
    };
  });

  const prohibited: ScorecardItem[] = [];
  for (const flag of kitani.prohibited) {
    if (!flag.claim.trim()) continue;
    const quoteOk = quoteAppears(transcript.text, flag.quote) || quoteAppears(transcript.text, flag.claim);
    if (!quoteOk) {
      notes.push(`Ignored a Kitani prohibited-claim flag for “${flag.claim}” because the quote was not in the transcript.`);
      continue;
    }
    const segment =
      findQuoteSegment(transcript.segments, flag.quote) ??
      findQuoteSegment(transcript.segments, flag.claim);
    prohibited.push({
      id: `kitani-ban-${normalizeText(flag.claim).replace(/\s+/g, "-")}`,
      kind: "prohibited_claim",
      label: flag.claim,
      required: true,
      status: "fail",
      timestamp:
        flag.timestamp && parseTimestamp(flag.timestamp)
          ? flag.timestamp
          : segment
            ? formatTimestamp(segment.start)
            : null,
      quote: flag.quote,
      reason: "Kitani flagged a banned or risky claim.",
      suggestedRewrite: flag.suggestedRewrite || `Rephrase “${flag.claim}”.`,
      source: "kitani",
    });
  }

  for (const local of localFlags) {
    const already = prohibited.some(
      (flag) => normalizeText(flag.label) === normalizeText(local.label),
    );
    if (!already) prohibited.push(local);
  }

  const requiredPassed = items.filter((item) => item.status === "pass").length;
  const requiredTotal = items.length;
  const scorePercent =
    requiredTotal === 0 ? 100 : Math.round((requiredPassed / requiredTotal) * 100);
  const overall: CheckStatus =
    items.some((item) => item.status === "fail") || prohibited.length > 0 ? "fail" : "pass";

  return {
    overall,
    scorePercent,
    requiredPassed,
    requiredTotal,
    items,
    prohibited,
    notes,
  };
}
