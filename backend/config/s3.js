const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand
} = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const region = process.env.AWS_REGION || 'eu-north-1';
const bucket = process.env.S3_BUCKET_NAME || 'photo-gallery-uploads';
const endpoint = process.env.S3_ENDPOINT || undefined;
const publicEndpoint = process.env.S3_PUBLIC_ENDPOINT || endpoint;

const s3 = new S3Client({
  region,
  endpoint,
  forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
  credentials: process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
    ? {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
      }
    : undefined
});

async function uploadObject(key, body, contentType) {
  await s3.send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: body,
    ContentType: contentType
  }));
  return `s3://${bucket}/${key}`;
}

async function createDownloadUrl(filepath, expiresIn = 3600, downloadFilename = null) {
  if (!filepath || !filepath.startsWith('s3://')) {
    return filepath;
  }

  const [bucketName, ...keyParts] = filepath.replace('s3://', '').split('/');
  const key = keyParts.join('/');
  const publicClient = publicEndpoint && publicEndpoint !== endpoint
    ? new S3Client({
        region,
        endpoint: publicEndpoint,
        forcePathStyle: true,
        credentials: {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'test',
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'test'
        }
      })
    : s3;

  const commandParams = {
    Bucket: bucketName,
    Key: key
  };
  if (downloadFilename) {
    const safeName = downloadFilename.replace(/["\r\n]/g, '_');
    commandParams.ResponseContentDisposition = `attachment; filename="${safeName}"`;
  }

  return getSignedUrl(publicClient, new GetObjectCommand(commandParams), { expiresIn });
}

async function deleteObject(filepath) {
  if (!filepath || !filepath.startsWith('s3://')) {
    return;
  }

  const [bucketName, ...keyParts] = filepath.replace('s3://', '').split('/');
  await s3.send(new DeleteObjectCommand({
    Bucket: bucketName,
    Key: keyParts.join('/')
  }));
}

function getThumbnailFilepath(filepath) {
  if (!filepath || !filepath.startsWith('s3://')) {
    return null;
  }

  const [bucketName, ...keyParts] = filepath.replace('s3://', '').split('/');
  const sourceKey = keyParts.join('/').replace(/\\/g, '/');
  if (!sourceKey || sourceKey.startsWith('thumbnails/')) {
    return null;
  }

  const directory = sourceKey.includes('/')
    ? sourceKey.substring(0, sourceKey.lastIndexOf('/') + 1)
    : '';
  const filename = sourceKey.substring(sourceKey.lastIndexOf('/') + 1);
  const basename = filename.replace(/\.[^.]+$/, '');
  return `s3://${bucketName}/thumbnails/${directory}${basename}-thumbnail.jpg`;
}

async function objectExists(filepath) {
  if (!filepath || !filepath.startsWith('s3://')) {
    return false;
  }

  const [bucketName, ...keyParts] = filepath.replace('s3://', '').split('/');
  try {
    await s3.send(new HeadObjectCommand({
      Bucket: bucketName,
      Key: keyParts.join('/')
    }));
    return true;
  } catch (err) {
    return false;
  }
}

async function resolvePhotoUrls(filepath) {
  const originalUrl = await createDownloadUrl(filepath);
  const thumbFilepath = getThumbnailFilepath(filepath);
  if (thumbFilepath && await objectExists(thumbFilepath)) {
    const thumbnailUrl = await createDownloadUrl(thumbFilepath);
    return { filepath: originalUrl, thumbnailUrl };
  }
  return { filepath: originalUrl, thumbnailUrl: originalUrl };
}

module.exports = {
  bucket,
  uploadObject,
  createDownloadUrl,
  deleteObject,
  getThumbnailFilepath,
  objectExists,
  resolvePhotoUrls
};
