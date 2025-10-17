import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

// R2 client configuration
const r2Client = new S3Client({
  region: 'auto',
  endpoint: process.env.CLOUDFLARE_R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.CLOUDFLARE_R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY!,
  },
});

const BUCKET_NAME = process.env.CLOUDFLARE_R2_IMAGES_BUCKET_NAME!;

export interface UploadResult {
  key: string;
  url: string;
  size: number;
}

export interface BookImage {
  key: string;
  url: string;
  size: number;
  lastModified: Date;
}

/**
 * Upload an image to R2
 */
export async function uploadBookImage(
  file: Buffer,
  fileName: string,
  contentType: string
): Promise<UploadResult> {
  const key = `books/${Date.now()}-${fileName}`;
  
  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
    Body: file,
    ContentType: contentType,
  });

  await r2Client.send(command);

  return {
    key,
    url: `https://images.christgrowth.com/${key}`,
    size: file.length,
  };
}

/**
 * Get a signed URL for an image (for private access)
 */
export async function getSignedImageUrl(key: string, expiresIn: number = 3600): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  return await getSignedUrl(r2Client, command, { expiresIn });
}

/**
 * Delete an image from R2
 */
export async function deleteBookImage(key: string): Promise<void> {
  const command = new DeleteObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  await r2Client.send(command);
}

/**
 * List all book images
 */
export async function listBookImages(): Promise<BookImage[]> {
  const command = new ListObjectsV2Command({
    Bucket: BUCKET_NAME,
    Prefix: 'books/',
  });

  const response = await r2Client.send(command);
  
  return (response.Contents || []).map(obj => ({
    key: obj.Key!,
    url: `${process.env.CLOUDFLARE_R2_ENDPOINT}/${BUCKET_NAME}/${obj.Key}`,
    size: obj.Size || 0,
    lastModified: obj.LastModified || new Date(),
  }));
}

/**
 * Get public URL for an image
 */
export function getPublicImageUrl(key: string): string {
  return `${process.env.CLOUDFLARE_R2_ENDPOINT}/${BUCKET_NAME}/${key}`;
}

/**
 * Generate presigned URL for uploading an image
 */
export async function getPresignedUploadUrl(key: string, contentType: string): Promise<string> {
  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
    ContentType: contentType,
  });

  return await getSignedUrl(r2Client, command, { expiresIn: 300 }); // 5 minutes
}

/**
 * Generate presigned URL for downloading an image
 */
export async function getPresignedDownloadUrl(key: string): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  return await getSignedUrl(r2Client, command, { expiresIn: 3600 }); // 1 hour
}

/**
 * Upload a podcast image to R2
 */
export async function uploadPodcastImage(
  file: Buffer,
  fileName: string,
  contentType: string
): Promise<UploadResult> {
  const key = `podcasts/${Date.now()}-${fileName}`;

  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
    Body: file,
    ContentType: contentType,
  });

  await r2Client.send(command);

  return {
    key,
    url: `https://images.christgrowth.com/${key}`,
    size: file.length,
  };
}

/**
 * Delete a podcast image from R2
 */
export async function deletePodcastImage(key: string): Promise<void> {
  const command = new DeleteObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  await r2Client.send(command);
}

/**
 * List all podcast images
 */
export async function listPodcastImages(): Promise<BookImage[]> {
  const command = new ListObjectsV2Command({
    Bucket: BUCKET_NAME,
    Prefix: 'podcasts/',
  });

  const response = await r2Client.send(command);

  return (response.Contents || []).map(obj => ({
    key: obj.Key!,
    url: `https://images.christgrowth.com/${obj.Key}`,
    size: obj.Size || 0,
    lastModified: obj.LastModified || new Date(),
  }));
}

/**
 * Upload a person image to R2
 */
export async function uploadPersonImage(
  file: Buffer,
  fileName: string,
  contentType: string
): Promise<UploadResult> {
  const key = `people/${Date.now()}-${fileName}`;

  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
    Body: file,
    ContentType: contentType,
  });

  await r2Client.send(command);

  return {
    key,
    url: `https://images.christgrowth.com/${key}`,
    size: file.length,
  };
}

/**
 * Delete a person image from R2
 */
export async function deletePersonImage(key: string): Promise<void> {
  const command = new DeleteObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  await r2Client.send(command);
}

/**
 * List all person images
 */
export async function listPersonImages(): Promise<BookImage[]> {
  const command = new ListObjectsV2Command({
    Bucket: BUCKET_NAME,
    Prefix: 'people/',
  });

  const response = await r2Client.send(command);

  return (response.Contents || []).map(obj => ({
    key: obj.Key!,
    url: `https://images.christgrowth.com/${obj.Key}`,
    size: obj.Size || 0,
    lastModified: obj.LastModified || new Date(),
  }));
}

/**
 * Upload a concert image to R2
 */
export async function uploadConcertImage(
  file: Buffer,
  fileName: string,
  contentType: string
): Promise<UploadResult> {
  const key = `concerts/${Date.now()}-${fileName}`;

  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
    Body: file,
    ContentType: contentType,
  });

  await r2Client.send(command);

  return {
    key,
    url: `https://images.christgrowth.com/${key}`,
    size: file.length,
  };
}

/**
 * Delete a concert image from R2
 */
export async function deleteConcertImage(key: string): Promise<void> {
  const command = new DeleteObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  await r2Client.send(command);
}

/**
 * List all concert images
 */
export async function listConcertImages(): Promise<BookImage[]> {
  const command = new ListObjectsV2Command({
    Bucket: BUCKET_NAME,
    Prefix: 'concerts/',
  });

  const response = await r2Client.send(command);

  return (response.Contents || []).map(obj => ({
    key: obj.Key!,
    url: `https://images.christgrowth.com/${obj.Key}`,
    size: obj.Size || 0,
    lastModified: obj.LastModified || new Date(),
  }));
}
