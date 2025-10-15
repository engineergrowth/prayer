import { S3Client, PutObjectCommand, DeleteObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';

// R2 client configuration
console.log('R2 Config:', {
  endpoint: import.meta.env.VITE_CLOUDFLARE_R2_ENDPOINT,
  accessKeyId: import.meta.env.VITE_CLOUDFLARE_R2_ACCESS_KEY_ID ? 'Set' : 'Missing',
  secretAccessKey: import.meta.env.VITE_CLOUDFLARE_R2_SECRET_ACCESS_KEY ? 'Set' : 'Missing',
  bucketName: import.meta.env.VITE_CLOUDFLARE_R2_BOOKS_BUCKET_NAME,
});

const r2Client = new S3Client({
  region: 'auto',
  endpoint: import.meta.env.VITE_CLOUDFLARE_R2_ENDPOINT,
  credentials: {
    accessKeyId: import.meta.env.VITE_CLOUDFLARE_R2_ACCESS_KEY_ID,
    secretAccessKey: import.meta.env.VITE_CLOUDFLARE_R2_SECRET_ACCESS_KEY,
  },
});

const BUCKET_NAME = import.meta.env.VITE_CLOUDFLARE_R2_IMAGES_BUCKET_NAME;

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
  try {
    const key = `books/${Date.now()}-${fileName}`;
    
    console.log('Starting upload:', {
      fileName,
      fileSize: file.size,
      fileType: file.type,
      key,
      bucket: BUCKET_NAME
    });
    
    // Convert File to ArrayBuffer for browser compatibility
    const arrayBuffer = await file.arrayBuffer();
    const buffer = new Uint8Array(arrayBuffer);
    
    console.log('File converted to buffer:', buffer.length, 'bytes');
    
    const command = new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
      Body: buffer,
      ContentType: file.type,
      ACL: 'public-read',
    });

    console.log('Sending command to R2...');
    const result = await r2Client.send(command);
    console.log('Upload successful:', result);

    const uploadResult = {
      key,
      url: `https://${import.meta.env.VITE_CLOUDFLARE_R2_IMAGES_BUCKET_NAME}.r2.dev/${key}`,
      size: file.size,
    };
    
    console.log('Returning result:', uploadResult);
    return uploadResult;
  } catch (error) {
    console.error('Upload error details:', error);
    throw error;
  }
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
    url: `https://${import.meta.env.VITE_CLOUDFLARE_R2_IMAGES_BUCKET_NAME}.r2.dev/${obj.Key}`,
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
