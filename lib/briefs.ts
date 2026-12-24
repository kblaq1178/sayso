import type { BriefItem, CampaignBrief } from "./types";
import { newId } from "./ids";

function asItems(value: unknown, kind: BriefItem["kind"], prefix: string): BriefItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((row, index) => {
      if (typeof row === "string") {
        return { id: `${prefix}-${index + 1}`, kind, text: row, required: true };
      }
      if (row && typeof row === "object") {
        const item = row as Partial<BriefItem>;
        return {
          id: item.id?.trim() || `${prefix}-${index + 1}`,
          kind,
          text: String(item.text ?? "").trim(),
          required: item.required !== false,
        };
      }
      return null;
    })
    .filter((item): item is BriefItem => Boolean(item?.text));
}

export function briefFromInput(input: Record<string, unknown>, existing?: CampaignBrief): CampaignBrief {
  const now = new Date().toISOString();
  return {
    id: existing?.id ?? newId("brief"),
    title: String(input.title ?? existing?.title ?? "Untitled brief").trim() || "Untitled brief",
    brand: String(input.brand ?? existing?.brand ?? "").trim(),
    platform: String(input.platform ?? existing?.platform ?? "").trim(),
    summary: String(input.summary ?? existing?.summary ?? "").trim(),
    talkingPoints: asItems(input.talkingPoints ?? existing?.talkingPoints, "talking_point", "tp"),
    promoCode: String(input.promoCode ?? existing?.promoCode ?? "").trim(),
    disclosures: asItems(input.disclosures ?? existing?.disclosures, "disclosure", "disc"),
    bannedClaims: Array.isArray(input.bannedClaims)
      ? input.bannedClaims.map((item) => String(item).trim()).filter(Boolean)
      : existing?.bannedClaims ?? [],
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    sample: false,
  };
}
