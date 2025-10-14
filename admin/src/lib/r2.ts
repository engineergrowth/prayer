import { S3Client, PutObjectCommand, DeleteObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';

// R2 client configuration
const r2Client = new S3Client({
  region: 'auto',
  endpoint: import.meta.env.VITE_CLOUDFLARE_R2_ENDPOINT,
  credentials: {
    accessKeyId: import.meta.env.VITE_CLOUDFLARE_R2_ACCESS_KEY_ID,
    secretAccessKey: import.meta.env.VITE_CLOUDFLARE_R2_SECRET_ACCESS_KEY,
  },
});

const BUCKET_NAME = import.meta.env.VITE_CLOUDFLARE_R2_BOOKS_BUCKET_NAME;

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
  file: File,
  fileName: string
): Promise<UploadResult> {
  const key = `books/${Date.now()}-${fileName}`;
  
  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
    Body: file,
    ContentType: file.type,
    ACL: 'public-read',
  });

  await r2Client.send(command);

  return {
    key,
    url: `${import.meta.env.VITE_CLOUDFLARE_R2_ENDPOINT}/${BUCKET_NAME}/${key}`,
    size: file.size,
  };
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
    url: `${import.meta.env.VITE_CLOUDFLARE_R2_ENDPOINT}/${BUCKET_NAME}/${obj.Key}`,
    size: obj.Size || 0,
    lastModified: obj.LastModified || new Date(),
  }));
}

/**
 * Get public URL for an image
 */
export function getPublicImageUrl(key: string): string {
  return `${import.meta.env.VITE_CLOUDFLARE_R2_ENDPOINT}/${BUCKET_NAME}/${key}`;
}
