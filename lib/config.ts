import type { IntegrationStatus } from "./types";

function present(name: string): boolean {
  return Boolean(process.env[name]?.trim());
}

export function getIntegrationStatus(): IntegrationStatus {
  return {
    vidaio: present("VIDAIO_API_KEY"),
    kitani: present("KITANI_API_KEY"),
    hippius:
      present("HIPPIUS_S3_ACCESS_KEY") &&
      present("HIPPIUS_S3_SECRET_KEY") &&
      present("HIPPIUS_S3_BUCKET"),
    kitaniModel: process.env.KITANI_MODEL?.trim() || "qwen/qwen4-35b-a3b",
  };
}

export function vidaioKey(): string {
  return process.env.VIDAIO_API_KEY?.trim() ?? "";
}

export function kitaniKey(): string {
  return process.env.KITANI_API_KEY?.trim() ?? "";
}

export function hippiusConfig() {
  return {
    accessKey: process.env.HIPPIUS_S3_ACCESS_KEY?.trim() ?? "",
    secretKey: process.env.HIPPIUS_S3_SECRET_KEY?.trim() ?? "",
    bucket: process.env.HIPPIUS_S3_BUCKET?.trim() ?? "",
    endpoint: process.env.HIPPIUS_S3_ENDPOINT?.trim() || "https://s3.hippius.com",
    region: process.env.HIPPIUS_S3_REGION?.trim() || "decentralized",
  };
}

export const MAX_UPLOAD_BYTES = 80 * 1024 * 1024;
