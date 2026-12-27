const { S3Client, GetObjectCommand, PutObjectCommand } = require('@aws-sdk/client-s3');
const { Jimp } = require('jimp');

const THUMBNAIL_PREFIX = 'thumbnails/';
const THUMBNAIL_WIDTH = 400;

function streamToBuffer(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream.on('data', chunk => chunks.push(Buffer.from(chunk)));
    stream.on('end', () => resolve(Buffer.concat(chunks)));
    stream.on('error', reject);
  });
}

function decodeS3Key(key) {
  return decodeURIComponent(key.replace(/\+/g, ' '));
}

function getThumbnailKey(sourceKey) {
  const normalizedKey = sourceKey.replace(/\\/g, '/');
  const directory = normalizedKey.includes('/')
    ? normalizedKey.substring(0, normalizedKey.lastIndexOf('/') + 1)
    : '';
  const filename = normalizedKey.substring(normalizedKey.lastIndexOf('/') + 1);
  const basename = filename.replace(/\.[^.]+$/, '');
  return `${THUMBNAIL_PREFIX}${directory}${basename}-thumbnail.jpg`;
}

function validateSupportedSource(sourceKey) {
  return /\.(jpe?g|png|gif|webp)$/i.test(sourceKey);
}

exports.getThumbnailKey = getThumbnailKey;
exports.streamToBuffer = streamToBuffer;

exports.handler = async (event) => {
  const region = process.env.AWS_REGION || 'eu-north-1';
  const s3 = new S3Client({
    region,
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true'
  });

  const results = [];

  for (const record of event.Records || []) {
    const bucket = record.s3?.bucket?.name;
    const sourceKey = decodeS3Key(record.s3?.object?.key || '');

    if (!bucket || !sourceKey || sourceKey.startsWith(THUMBNAIL_PREFIX)) {
      continue;
    }

    if (!validateSupportedSource(sourceKey)) {
      results.push({ key: sourceKey, status: 'skipped', reason: 'unsupported-file-type' });
      continue;
    }

    const getResult = await s3.send(new GetObjectCommand({
      Bucket: bucket,
      Key: sourceKey
    }));
    const sourceBuffer = await streamToBuffer(getResult.Body);

    const image = await Jimp.read(sourceBuffer);
    image.scaleToFit({ w: THUMBNAIL_WIDTH, h: THUMBNAIL_WIDTH });
    const thumbnail = await image.getBuffer('image/jpeg', { quality: 82 });
    const thumbnailKey = getThumbnailKey(sourceKey);

    await s3.send(new PutObjectCommand({
      Bucket: bucket,
      Key: thumbnailKey,
      Body: thumbnail,
      ContentType: 'image/jpeg'
    }));

    results.push({
      key: sourceKey,
      thumbnailKey,
      status: 'created'
    });
  }

  console.log(JSON.stringify({
    function: 'photo-gallery-thumbnail',
    processed: results.length,
    results
  }));

  return { processed: results.length, results };
};
