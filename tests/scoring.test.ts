import { describe, expect, it } from "vitest";
import { SAMPLE_BRIEFS } from "../lib/sample-briefs";
import {
  formatTimestamp,
  parseTimestamp,
} from "../lib/time";
import {
  parseKitaniJson,
  quoteAppears,
  requiredBriefItems,
  scanBannedClaims,
  scoreBrief,
} from "../lib/scoring";
import type { KitaniComplianceResult, Transcript } from "../lib/types";

const brief = SAMPLE_BRIEFS[0];

const transcript: Transcript = {
  language: "en",
  speakers: 1,
  text: "This is a paid partnership. LumenPay lets you send and receive stablecoins. Transfers settle in seconds with low fees. You keep control of your own wallet. Use code LUMEN20. Download LumenPay and try a test transfer. #ad",
  srt: "",
  segments: [
    { start: 0.4, end: 3.2, text: "This is a paid partnership.", speaker: "SPEAKER_00" },
    { start: 3.4, end: 7.8, text: "LumenPay lets you send and receive stablecoins." },
    { start: 8.0, end: 11.5, text: "Transfers settle in seconds with low fees." },
    { start: 11.7, end: 14.9, text: "You keep control of your own wallet." },
    { start: 15.0, end: 17.2, text: "Use code LUMEN20." },
    { start: 17.4, end: 21.0, text: "Download LumenPay and try a test transfer. #ad" },
  ],
};

function passingKitani(): KitaniComplianceResult {
  return {
    items: [
      {
        id: "tp-what",
        kind: "talking_point",
        label: "LumenPay lets you send and receive stablecoins",
        status: "pass",
        timestamp: "00:03",
        quote: "LumenPay lets you send and receive stablecoins.",
        reason: "Spoken clearly.",
      },
      {
        id: "tp-fees",
        kind: "talking_point",
        label: "Transfers settle in seconds with low fees",
        status: "pass",
        timestamp: "00:08",
        quote: "Transfers settle in seconds with low fees.",
        reason: "Spoken clearly.",
      },
      {
        id: "tp-wallet",
        kind: "talking_point",
        label: "You keep control of your own wallet",
        status: "pass",
        timestamp: "00:11",
        quote: "You keep control of your own wallet.",
        reason: "Spoken clearly.",
      },
      {
        id: "tp-cta",
        kind: "talking_point",
        label: "Download LumenPay and try a test transfer",
        status: "pass",
        timestamp: "00:17",
        quote: "Download LumenPay and try a test transfer.",
        reason: "Spoken clearly.",
      },
      {
        id: "disc-ad",
        kind: "disclosure",
        label: "#ad",
        status: "pass",
        timestamp: "00:17",
        quote: "#ad",
        reason: "Hashtag present.",
      },
      {
        id: "disc-partner",
        kind: "disclosure",
        label: "paid partnership",
        status: "pass",
        timestamp: "00:00",
        quote: "This is a paid partnership.",
        reason: "Disclosure spoken.",
      },
      {
        id: "promo_code",
        kind: "promo_code",
        label: "LUMEN20",
        status: "pass",
        timestamp: "00:15",
        quote: "Use code LUMEN20.",
        reason: "Promo code spoken.",
      },
    ],
    prohibited: [],
  };
}

describe("timestamp helpers", () => {
  it("formats and parses MM:SS", () => {
    expect(formatTimestamp(75.9)).toBe("01:15");
    expect(parseTimestamp("01:15")).toBe(75);
    expect(parseTimestamp("1:15")).toBe(75);
    expect(parseTimestamp("bad")).toBeNull();
  });
});

describe("brief scoring", () => {
  it("lists required talking points, disclosures, and promo code", () => {
    const items = requiredBriefItems(brief);
    expect(items.map((item) => item.id)).toEqual([
      "tp-what",
      "tp-fees",
      "tp-wallet",
      "tp-cta",
      "disc-ad",
      "disc-partner",
      "promo_code",
    ]);
  });

  it("passes when Kitani results match the transcript", () => {
    const scorecard = scoreBrief({
      brief,
      transcript,
      kitani: passingKitani(),
      kitaniConfigured: true,
    });
    expect(scorecard.overall).toBe("pass");
    expect(scorecard.scorePercent).toBe(100);
    expect(scorecard.requiredPassed).toBe(7);
    expect(scorecard.prohibited).toHaveLength(0);
  });

  it("fails a required item Kitani marked missing", () => {
    const kitani = passingKitani();
    kitani.items = kitani.items.map((item) =>
      item.id === "tp-fees"
        ? { ...item, status: "fail", quote: null, timestamp: null, reason: "Not spoken." }
        : item,
    );
    const scorecard = scoreBrief({
      brief,
      transcript,
      kitani,
      kitaniConfigured: true,
    });
    expect(scorecard.overall).toBe("fail");
    expect(scorecard.items.find((item) => item.id === "tp-fees")?.status).toBe("fail");
    expect(scorecard.scorePercent).toBe(Math.round((6 / 7) * 100));
  });

  it("does not accept a Kitani pass whose quote is absent from the transcript", () => {
    const kitani = passingKitani();
    kitani.items = kitani.items.map((item) =>
      item.id === "promo_code"
        ? { ...item, quote: "Use code FAKECODE.", timestamp: "00:15" }
        : item,
    );
    const scorecard = scoreBrief({
      brief,
      transcript,
      kitani,
      kitaniConfigured: true,
    });
    expect(scorecard.items.find((item) => item.id === "promo_code")?.status).toBe("fail");
    expect(scorecard.overall).toBe("fail");
  });

  it("flags a banned claim found by Kitani and keeps the suggested rewrite", () => {
    const dirty: Transcript = {
      ...transcript,
      text: `${transcript.text} This is guaranteed returns.`,
      segments: [
        ...transcript.segments,
        { start: 22, end: 25, text: "This is guaranteed returns." },
      ],
    };
    const kitani = passingKitani();
    kitani.prohibited = [
      {
        claim: "guaranteed returns",
        timestamp: "00:22",
        quote: "This is guaranteed returns.",
        suggestedRewrite: "Returns are not guaranteed. Only use funds you can afford to lose.",
      },
    ];
    const scorecard = scoreBrief({
      brief,
      transcript: dirty,
      kitani,
      kitaniConfigured: true,
    });
    expect(scorecard.overall).toBe("fail");
    expect(scorecard.prohibited[0]?.suggestedRewrite).toMatch(/not guaranteed/i);
    expect(scorecard.prohibited[0]?.timestamp).toBe("00:22");
  });

  it("marks every required item UNVERIFIED when Kitani is not configured", () => {
    const scorecard = scoreBrief({
      brief,
      transcript,
      kitani: null,
      kitaniConfigured: false,
    });
    expect(scorecard.overall).toBe("unverified");
    expect(scorecard.scorePercent).toBeNull();
    expect(scorecard.items.every((item) => item.status === "unverified")).toBe(true);
  });

  it("never treats a missing transcript as a pass", () => {
    const scorecard = scoreBrief({
      brief,
      transcript: null,
      kitani: passingKitani(),
      kitaniConfigured: true,
    });
    expect(scorecard.overall).toBe("unverified");
    expect(scorecard.items.every((item) => item.status === "unverified")).toBe(true);
  });

  it("finds banned phrases with a local transcript scan", () => {
    const dirty: Transcript = {
      ...transcript,
      text: `${transcript.text} Totally risk-free.`,
      segments: [...transcript.segments, { start: 30, end: 32, text: "Totally risk-free." }],
    };
    const flags = scanBannedClaims(brief, dirty);
    expect(flags.some((flag) => flag.label === "risk-free")).toBe(true);
    expect(flags[0]?.timestamp).toBe("00:30");
  });

  it("parses Kitani JSON even when wrapped in a fence", () => {
    const parsed = parseKitaniJson(`\`\`\`json
${JSON.stringify(passingKitani())}
\`\`\``);
    expect(parsed.items).toHaveLength(7);
  });

  it("matches quotes after normalizing punctuation", () => {
    expect(quoteAppears("Use code LUMEN20!", "use code lumen20")).toBe(true);
    expect(quoteAppears("hello", "missing line")).toBe(false);
  });
});
