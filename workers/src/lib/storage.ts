import { ObjectStorageClient, PutObjectRequest, GetObjectRequest } from 'oci-objectstorage';
import { ConfigFileAuthenticationDetailsProvider } from 'oci-common';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config';
import { logger } from './logger';

let client: ObjectStorageClient | null = null;

/**
 * Initialize OCI Object Storage client
 */
function getClient(): ObjectStorageClient {
  if (client) return client;

  // In production, use config file or instance principal
  // For local dev, we'll skip OCI and use local storage
  if (!config.oci.tenancyId) {
    throw new Error('OCI not configured');
  }

  const provider = new ConfigFileAuthenticationDetailsProvider();
  client = new ObjectStorageClient({ authenticationDetailsProvider: provider });
  
  return client;
}

/**
 * Upload a file to OCI Object Storage
 */
export async function uploadFile(
  bucket: string,
  objectName: string,
  filePath: string,
  contentType?: string
): Promise<string> {
  const storageClient = getClient();
  
  const fileStream = fs.createReadStream(filePath);
  const stats = fs.statSync(filePath);

  const request: PutObjectRequest = {
    namespaceName: config.oci.namespace,
    bucketName: bucket,
    objectName,
    putObjectBody: fileStream,
    contentLength: stats.size,
    contentType: contentType || 'application/octet-stream',
  };

  logger.info('Uploading to OCI', { bucket, objectName, size: stats.size });

  await storageClient.putObject(request);

  const objectUrl = `https://objectstorage.${config.oci.region}.oraclecloud.com/n/${config.oci.namespace}/b/${bucket}/o/${encodeURIComponent(objectName)}`;
  
  logger.info('Upload complete', { objectUrl });
  
  return objectUrl;
}

/**
 * Download a file from OCI Object Storage
 */
export async function downloadFile(
  bucket: string,
  objectName: string,
  outputPath: string
): Promise<void> {
  const storageClient = getClient();

  const request: GetObjectRequest = {
    namespaceName: config.oci.namespace,
    bucketName: bucket,
    objectName,
  };

  logger.info('Downloading from OCI', { bucket, objectName });

  const response = await storageClient.getObject(request);
  
  // Ensure output directory exists
  await fs.promises.mkdir(path.dirname(outputPath), { recursive: true });
  
  // Write the stream to file
  const writeStream = fs.createWriteStream(outputPath);
  
  await new Promise<void>((resolve, reject) => {
    (response.value as NodeJS.ReadableStream)
      .pipe(writeStream)
      .on('finish', resolve)
      .on('error', reject);
  });

  logger.info('Download complete', { outputPath });
}

/**
 * Generate a pre-signed URL for upload
 */
export async function generateUploadUrl(
  bucket: string,
  objectName: string,
  expiresInSeconds: number = 3600
): Promise<{ url: string; headers: Record<string, string> }> {
  // OCI uses Pre-Authenticated Requests (PARs)
  // For MVP, we'll use a simplified approach with direct upload through backend
  
  const storageClient = getClient();
  
  // Create a PAR for this object
  const response = await storageClient.createPreauthenticatedRequest({
    namespaceName: config.oci.namespace,
    bucketName: bucket,
    createPreauthenticatedRequestDetails: {
      name: `upload-${objectName}-${Date.now()}`,
      objectName,
      accessType: 'ObjectWrite',
      timeExpires: new Date(Date.now() + expiresInSeconds * 1000),
    },
  });

  const parUrl = `https://objectstorage.${config.oci.region}.oraclecloud.com${response.preauthenticatedRequest?.accessUri}`;

  return {
    url: parUrl,
    headers: {
      'Content-Type': 'video/mp4',
    },
  };
}

/**
 * Generate a pre-signed URL for download
 */
export async function generateDownloadUrl(
  bucket: string,
  objectName: string,
  expiresInSeconds: number = 3600
): Promise<string> {
  const storageClient = getClient();
  
  const response = await storageClient.createPreauthenticatedRequest({
    namespaceName: config.oci.namespace,
    bucketName: bucket,
    createPreauthenticatedRequestDetails: {
      name: `download-${objectName}-${Date.now()}`,
      objectName,
      accessType: 'ObjectRead',
      timeExpires: new Date(Date.now() + expiresInSeconds * 1000),
    },
  });

  return `https://objectstorage.${config.oci.region}.oraclecloud.com${response.preauthenticatedRequest?.accessUri}`;
}

/**
 * Delete an object from OCI Object Storage
 */
export async function deleteFile(bucket: string, objectName: string): Promise<void> {
  const storageClient = getClient();

  await storageClient.deleteObject({
    namespaceName: config.oci.namespace,
    bucketName: bucket,
    objectName,
  });

  logger.info('File deleted', { bucket, objectName });
}

// For local development without OCI
export const localStorage = {
  basePath: config.worker.tempDir,

  async upload(bucket: string, objectName: string, filePath: string): Promise<string> {
    const destDir = path.join(this.basePath, bucket);
    await fs.promises.mkdir(destDir, { recursive: true });
    
    const destPath = path.join(destDir, objectName);
    await fs.promises.copyFile(filePath, destPath);
    
    return `file://${destPath}`;
  },

  async download(bucket: string, objectName: string, outputPath: string): Promise<void> {
    const srcPath = path.join(this.basePath, bucket, objectName);
    await fs.promises.copyFile(srcPath, outputPath);
  },

  async delete(bucket: string, objectName: string): Promise<void> {
    const filePath = path.join(this.basePath, bucket, objectName);
    await fs.promises.unlink(filePath);
  },
};
