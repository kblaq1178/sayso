import { getIntegrationStatus, kitaniKey } from "../config";
import { parseKitaniJson, requiredBriefItems } from "../scoring";
import { transcriptForPrompt } from "../transcript";
import type { CampaignBrief, KitaniComplianceResult, Transcript } from "../types";

const API = "https://api.kitani.ai/v1";

export class KitaniError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

export async function checkBriefWithKitani(
  brief: CampaignBrief,
  transcript: Transcript,
): Promise<{ result: KitaniComplianceResult; raw: string; model: string }> {
  const model = getIntegrationStatus().kitaniModel;
  const items = requiredBriefItems(brief);
  const system = `You check creator talking-head transcripts against a campaign brief.
Return ONLY a JSON object with this shape:
{
  "items": [
    {
      "id": "brief item id",
      "kind": "talking_point" | "promo_code" | "disclosure",
      "label": "brief item text",
      "status": "pass" | "fail",
      "timestamp": "MM:SS" or null,
      "quote": "exact words from the transcript" or null,
      "reason": "short explanation"
    }
  ],
  "prohibited": [
    {
      "claim": "banned phrase or risky claim",
      "timestamp": "MM:SS" or null,
      "quote": "exact words from the transcript",
      "suggestedRewrite": "safer line the creator could say instead"
    }
  ]
}
Rules:
- Judge only what is in the timestamped transcript.
- A talking point passes only if the creator clearly covers that idea.
- A disclosure or promo code must actually appear.
- timestamp must be copied from the transcript line, formatted MM:SS.
- quote must be copied from the transcript, not invented.
- Flag every banned claim that appears, plus close paraphrases that make the same risky promise.
- If a banned claim does not appear, omit it from prohibited.
- Do not add keys other than items and prohibited.`;

  const user = JSON.stringify(
    {
      brief: {
        title: brief.title,
        brand: brief.brand,
        platform: brief.platform,
        requiredItems: items,
        bannedClaims: brief.bannedClaims,
      },
      transcript: transcriptForPrompt(transcript),
    },
    null,
    2,
  );

  const response = await fetch(`${API}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${kitaniKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      max_tokens: 4096,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });

  const payload = (await response.json()) as {
    error?: { message?: string };
    detail?: string;
    choices?: { message?: { content?: string } }[];
  };
  if (!response.ok) {
    throw new KitaniError(
      payload.error?.message || payload.detail || `Kitani request failed (${response.status})`,
      response.status,
    );
  }
  const raw = payload.choices?.[0]?.message?.content?.trim() ?? "";
  if (!raw) throw new KitaniError("Kitani returned an empty completion.");
  return { result: parseKitaniJson(raw), raw, model };
}
