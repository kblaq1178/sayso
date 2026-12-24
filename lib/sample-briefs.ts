import type { CampaignBrief } from "./types";

const now = "2026-12-23T00:00:00.000Z";

export const SAMPLE_BRIEFS: CampaignBrief[] = [
  {
    id: "sample-lumenpay-ambassador",
    title: "LumenPay ambassador talking-head",
    brand: "LumenPay",
    platform: "YouTube / TikTok / Instagram Reels",
    summary:
      "A 45–90s talking-head for a fictional Web3 payments ambassador program. Creators explain send-and-receive, name the promo code, and disclose the partnership. No investment language.",
    talkingPoints: [
      {
        id: "tp-what",
        kind: "talking_point",
        text: "LumenPay lets you send and receive stablecoins",
        required: true,
      },
      {
        id: "tp-fees",
        kind: "talking_point",
        text: "Transfers settle in seconds with low fees",
        required: true,
      },
      {
        id: "tp-wallet",
        kind: "talking_point",
        text: "You keep control of your own wallet",
        required: true,
      },
      {
        id: "tp-cta",
        kind: "talking_point",
        text: "Download LumenPay and try a test transfer",
        required: true,
      },
    ],
    promoCode: "LUMEN20",
    disclosures: [
      {
        id: "disc-ad",
        kind: "disclosure",
        text: "#ad",
        required: true,
      },
      {
        id: "disc-partner",
        kind: "disclosure",
        text: "paid partnership",
        required: true,
      },
    ],
    bannedClaims: [
      "guaranteed returns",
      "risk-free",
      "get rich",
      "financial advice",
      "100x",
    ],
    createdAt: now,
    updatedAt: now,
    sample: true,
  },
  {
    id: "sample-northstar-wallet",
    title: "Northstar Wallet creator cut",
    brand: "Northstar Wallet",
    platform: "YouTube",
    summary:
      "A longer YouTube talking-head for a fictional self-custody wallet. Cover setup, recovery phrase safety, and the affiliate disclosure. Do not promise profits.",
    talkingPoints: [
      {
        id: "ns-setup",
        kind: "talking_point",
        text: "Northstar Wallet is a self-custody wallet",
        required: true,
      },
      {
        id: "ns-phrase",
        kind: "talking_point",
        text: "Write down your recovery phrase and never share it",
        required: true,
      },
      {
        id: "ns-networks",
        kind: "talking_point",
        text: "Supports Bitcoin and Ethereum",
        required: true,
      },
    ],
    promoCode: "NORTHSTAR",
    disclosures: [
      {
        id: "ns-ad",
        kind: "disclosure",
        text: "#ad",
        required: true,
      },
      {
        id: "ns-aff",
        kind: "disclosure",
        text: "affiliate link",
        required: true,
      },
    ],
    bannedClaims: ["guaranteed profit", "can't lose", "insider tip", "risk-free"],
    createdAt: now,
    updatedAt: now,
    sample: true,
  },
];
