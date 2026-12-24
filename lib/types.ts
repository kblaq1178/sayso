export type CheckStatus = "pass" | "fail" | "unverified";
export type SubnetStatus = "ok" | "failed" | "unverified" | "skipped";
export type RunStatus = "queued" | "running" | "completed" | "failed";

export type BriefItemKind = "talking_point" | "promo_code" | "disclosure";

export interface BriefItem {
  id: string;
  kind: BriefItemKind;
  text: string;
  required: boolean;
}

export interface CampaignBrief {
  id: string;
  title: string;
  brand: string;
  platform: string;
  summary: string;
  talkingPoints: BriefItem[];
  promoCode: string;
  disclosures: BriefItem[];
  bannedClaims: string[];
  createdAt: string;
  updatedAt: string;
  sample?: boolean;
}

export interface TranscriptSegment {
  start: number;
  end: number;
  text: string;
  speaker?: string;
}

export interface Transcript {
  language?: string;
  speakers?: number;
  segments: TranscriptSegment[];
  text: string;
  srt: string;
}

export interface KitaniItemResult {
  id: string;
  kind: BriefItemKind;
  label: string;
  status: "pass" | "fail";
  timestamp: string | null;
  quote: string | null;
  reason: string;
}

export interface KitaniProhibitedFlag {
  claim: string;
  timestamp: string | null;
  quote: string | null;
  suggestedRewrite: string;
}

export interface KitaniComplianceResult {
  items: KitaniItemResult[];
  prohibited: KitaniProhibitedFlag[];
}

export interface ScorecardItem {
  id: string;
  kind: BriefItemKind | "prohibited_claim";
  label: string;
  required: boolean;
  status: CheckStatus;
  timestamp: string | null;
  quote: string | null;
  reason: string;
  suggestedRewrite?: string;
  source: "kitani" | "local" | "none";
}

export interface Scorecard {
  overall: CheckStatus;
  scorePercent: number | null;
  requiredPassed: number;
  requiredTotal: number;
  items: ScorecardItem[];
  prohibited: ScorecardItem[];
  notes: string[];
}

export interface SubnetRecord {
  id: string;
  name: string;
  netuid: number;
  role: string;
  status: SubnetStatus;
  latencyMs: number | null;
  inputSha256: string | null;
  outputSha256: string | null;
  detail: string;
  taskIds?: string[];
}

export interface CompressionStats {
  beforeBytes: number;
  afterBytes: number | null;
  codec: string | null;
  verified: boolean;
  skipped?: boolean;
  reason?: string | null;
}

export interface MediaRef {
  kind: "original" | "compressed" | "srt" | "receipt";
  contentType: string;
  sha256: string;
  sizeBytes: number;
  hippiusKey?: string;
  playbackUrl?: string;
}

export interface RunRecord {
  id: string;
  briefId: string;
  briefTitle: string;
  status: RunStatus;
  stage: string;
  message: string;
  createdAt: string;
  updatedAt: string;
  originalFilename: string;
  originalBytes: number;
  durationSeconds: number | null;
  transcript: Transcript | null;
  scorecard: Scorecard | null;
  compression: CompressionStats | null;
  media: MediaRef[];
  subnets: SubnetRecord[];
  receiptId: string;
  error: string | null;
}

export interface IntegrationStatus {
  vidaio: boolean;
  kitani: boolean;
  hippius: boolean;
  kitaniModel: string;
}
