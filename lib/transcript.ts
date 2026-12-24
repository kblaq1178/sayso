import type { Transcript, TranscriptSegment } from "./types";
import { formatTimestamp } from "./time";

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

function parseClock(value: unknown): number | null {
  if (typeof value !== "string") return asNumber(value);
  const trimmed = value.trim().replace(",", ".");
  const hms = /^(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/.exec(trimmed);
  if (hms) {
    const hours = hms[1] ? Number(hms[1]) : 0;
    return hours * 3600 + Number(hms[2]) * 60 + Number(hms[3]);
  }
  return asNumber(trimmed);
}

function segmentFromUnknown(row: Record<string, unknown>): TranscriptSegment | null {
  const text = String(row.text ?? row.transcript ?? row.sentence ?? "").trim();
  if (!text) return null;
  const start =
    parseClock(row.start) ??
    parseClock(row.start_time) ??
    parseClock(row.startTime) ??
    parseClock(row.begin) ??
    0;
  const end =
    parseClock(row.end) ??
    parseClock(row.end_time) ??
    parseClock(row.endTime) ??
    start;
  const speaker = row.speaker ?? row.speaker_id ?? row.speakerId;
  return {
    start,
    end,
    text,
    speaker: speaker ? String(speaker) : undefined,
  };
}

export function parseTranscriptJson(payload: unknown): TranscriptSegment[] {
  if (!payload) return [];
  if (Array.isArray(payload)) {
    return payload
      .map((row) => (row && typeof row === "object" ? segmentFromUnknown(row as Record<string, unknown>) : null))
      .filter((row): row is TranscriptSegment => Boolean(row));
  }
  if (typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    for (const key of ["segments", "lines", "utterances", "results", "transcript"]) {
      if (Array.isArray(obj[key])) return parseTranscriptJson(obj[key]);
    }
  }
  return [];
}

export function parseSrt(srt: string): TranscriptSegment[] {
  const blocks = srt.replace(/\r/g, "").split(/\n\s*\n/);
  const segments: TranscriptSegment[] = [];
  for (const block of blocks) {
    const lines = block.split("\n").map((line) => line.trim()).filter(Boolean);
    if (lines.length < 2) continue;
    const timeLine = lines.find((line) => line.includes("-->"));
    if (!timeLine) continue;
    const [startRaw, endRaw] = timeLine.split("-->").map((part) => part.trim());
    const start = parseClock(startRaw);
    const end = parseClock(endRaw);
    const text = lines.slice(lines.indexOf(timeLine) + 1).join(" ").trim();
    if (start == null || !text) continue;
    segments.push({ start, end: end ?? start, text });
  }
  return segments;
}

export function segmentsToSrt(segments: TranscriptSegment[]): string {
  return segments
    .map((segment, index) => {
      const start = toSrtTime(segment.start);
      const end = toSrtTime(Math.max(segment.end, segment.start + 0.4));
      const speaker = segment.speaker ? `[${segment.speaker}] ` : "";
      return `${index + 1}\n${start} --> ${end}\n${speaker}${segment.text}\n`;
    })
    .join("\n");
}

function toSrtTime(seconds: number): string {
  const msTotal = Math.max(0, Math.round(seconds * 1000));
  const hours = Math.floor(msTotal / 3_600_000);
  const minutes = Math.floor((msTotal % 3_600_000) / 60_000);
  const secs = Math.floor((msTotal % 60_000) / 1000);
  const ms = msTotal % 1000;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
}

export function buildTranscript(options: {
  json?: unknown;
  srt?: string;
  language?: string;
  speakers?: number;
}): Transcript | null {
  const fromJson = parseTranscriptJson(options.json);
  const fromSrt = options.srt ? parseSrt(options.srt) : [];
  const segments = fromJson.length ? fromJson : fromSrt;
  if (!segments.length) return null;
  const srt = options.srt?.trim() ? options.srt : segmentsToSrt(segments);
  return {
    language: options.language,
    speakers: options.speakers,
    segments,
    text: segments.map((segment) => segment.text).join(" "),
    srt,
  };
}

export function transcriptForPrompt(transcript: Transcript): string {
  return transcript.segments
    .map((segment) => {
      const speaker = segment.speaker ? ` ${segment.speaker}` : "";
      return `[${formatTimestamp(segment.start)}]${speaker} ${segment.text}`;
    })
    .join("\n");
}
