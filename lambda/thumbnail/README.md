# Photo Gallery Thumbnail Lambda

This Lambda function creates a 400-pixel JPEG thumbnail whenever a supported image is uploaded to S3.

## Behavior

- Reads the S3 event bucket and object key.
- Downloads the original image.
- Creates an image no wider or taller than 400 pixels.
- Writes the result to `thumbnails/<source-directory>/<filename>-thumbnail.jpg`.
- Skips thumbnail objects to avoid recursive processing.
- Logs the processing result to CloudWatch Logs or LocalStack logs.

## Supported formats

JPEG, PNG, GIF and WebP.

## Required environment variables

- `AWS_REGION`: AWS region, for example `eu-north-1`.
- `S3_ENDPOINT`: Optional LocalStack endpoint such as `http://host.docker.internal:4566`.
- `S3_FORCE_PATH_STYLE`: Set to `true` for LocalStack.

## S3 trigger

Configure an S3 `ObjectCreated:*` event for the photo bucket.

Use an S3 prefix filter such as `uploads/` if original photos are stored there. Exclude `thumbnails/` because thumbnail objects are written there.
