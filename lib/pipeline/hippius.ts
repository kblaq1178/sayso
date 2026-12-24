import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { hippiusConfig } from "../config";

function client(): S3Client {
  const cfg = hippiusConfig();
  return new S3Client({
    endpoint: cfg.endpoint,
    region: cfg.region,
    credentials: {
      accessKeyId: cfg.accessKey,
      secretAccessKey: cfg.secretKey,
    },
    forcePathStyle: true,
  });
}

export async function ensureBucket(): Promise<string> {
  const cfg = hippiusConfig();
  const s3 = client();
  try {
    await s3.send(new HeadBucketCommand({ Bucket: cfg.bucket }));
  } catch {
    await s3.send(new CreateBucketCommand({ Bucket: cfg.bucket }));
  }
  return cfg.bucket;
}

export async function putObject(options: {
  key: string;
  body: Buffer;
  contentType: string;
}): Promise<{ key: string; playbackUrl: string }> {
  const cfg = hippiusConfig();
  const s3 = client();
  await s3.send(
    new PutObjectCommand({
      Bucket: cfg.bucket,
      Key: options.key,
      Body: options.body,
      ContentType: options.contentType,
    }),
  );
  const playbackUrl = await getSignedUrl(
    s3,
    new GetObjectCommand({ Bucket: cfg.bucket, Key: options.key }),
    { expiresIn: 60 * 60 * 24 },
  );
  return { key: options.key, playbackUrl };
}

export async function presignGet(key: string, expiresIn = 60 * 60 * 24): Promise<string> {
  const cfg = hippiusConfig();
  return getSignedUrl(
    client(),
    new GetObjectCommand({ Bucket: cfg.bucket, Key: key }),
    { expiresIn: Math.min(expiresIn, 604800) },
  );
}
