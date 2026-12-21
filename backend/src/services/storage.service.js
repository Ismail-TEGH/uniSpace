// Cloudflare R2 through the S3 SDK. This is the only file that imports the AWS SDK, so the rest of the
// app (and the tests) talk to R2 only through these four functions.
// R2 needs region "auto" and the account endpoint https://<account>.r2.cloudflarestorage.com.
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import ApiError from '../utils/ApiError.js';

let client; // created on first use, so the app and the tests start without R2 settings
const getClient = () => {
  client ??= new S3Client({
    region: 'auto', // required by the SDK, ignored by R2
    endpoint: process.env.R2_ENDPOINT,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    },
    // Newer SDK versions add a checksum to every upload by default; a browser PUT cannot compute it.
    requestChecksumCalculation: 'WHEN_REQUIRED',
  });
  return client;
};
const bucket = () => process.env.R2_BUCKET;

// Any failure to reach R2 is logged and becomes 502, never a bare 500 (spec: STORAGE_UNAVAILABLE).
const storageUnavailable = (error) => {
  console.error('R2 storage error:', error);
  return new ApiError(502, 'STORAGE_UNAVAILABLE', 'File storage is not reachable right now');
};

// A presigned PUT. The content type and the exact length are part of the signature, so R2 refuses a
// different type or size.
export async function signUpload({ key, contentType, sizeBytes, expiresIn }) {
  try {
    return await getSignedUrl(
      getClient(),
      new PutObjectCommand({
        Bucket: bucket(),
        Key: key,
        ContentType: contentType,
        ContentLength: sizeBytes,
      }),
      // The presigner leaves content-type out of the signature unless it is listed here.
      { expiresIn, signableHeaders: new Set(['content-type']) },
    );
  } catch (error) {
    throw storageUnavailable(error);
  }
}

// A short-lived presigned GET (signing is local, no network call).
export async function signDownload({ key, expiresIn }) {
  try {
    return await getSignedUrl(getClient(), new GetObjectCommand({ Bucket: bucket(), Key: key }), {
      expiresIn,
    });
  } catch (error) {
    throw storageUnavailable(error);
  }
}

// Returns { contentType, sizeBytes }, or null when the object does not exist.
export async function headObject(key) {
  try {
    const head = await getClient().send(new HeadObjectCommand({ Bucket: bucket(), Key: key }));
    return { contentType: head.ContentType, sizeBytes: head.ContentLength };
  } catch (error) {
    if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) return null;
    throw storageUnavailable(error);
  }
}

// Throws on failure; the caller decides what to do (the profile save only logs it).
export async function deleteObject(key) {
  await getClient().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
}
