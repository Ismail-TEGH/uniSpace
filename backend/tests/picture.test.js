// UC-03 task 5: picture upload URL, key checks on PUT /api/profile/me, old-object cleanup, signed GET.
// The storage service is mocked, so no real R2 call is made.
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import prisma from '../src/db/index.js';
import { PICTURE_RULES } from '../src/constants.js';
import * as storage from '../src/services/storage.service.js';
import ApiError from '../src/utils/ApiError.js';
import { signAccessToken } from '../src/utils/session.js';

vi.mock('../src/services/storage.service.js', () => ({
  signUpload: vi.fn(),
  signDownload: vi.fn(),
  headObject: vi.fn(),
  deleteObject: vi.fn(),
}));

// Only used by the "signer failure" test below, which loads the real storage service.
vi.mock('@aws-sdk/s3-request-presigner', () => ({ getSignedUrl: vi.fn() }));

const resetDb = () =>
  prisma.$executeRawUnsafe(
    'TRUNCATE "skill", "course", "wallet_transaction", "wallet", "otp_code", "user_account", "university_domain", "university", "setting" CASCADE',
  );

let ali, sara, admin;
const cookieFor = (user) => [`access=${signAccessToken(user)}`];
const asPut = (user, body) =>
  request(app).put('/api/profile/me').set('Cookie', cookieFor(user)).send(body);
const asGet = (user) => request(app).get('/api/profile/me').set('Cookie', cookieFor(user));
const asUpload = (user, body) =>
  request(app).post('/api/profile/picture-upload-url').set('Cookie', cookieFor(user)).send(body);

const makeUser = (email, universityId, role = 'STUDENT') =>
  prisma.userAccount.create({
    data: {
      email,
      fullName: email,
      passwordHash: 'x',
      universityId,
      role,
      isVerified: true,
      status: 'ACTIVE',
    },
  });
const keyOf = (user, n = 1, ext = 'jpg') =>
  `profiles/${user.id}/${String(n).repeat(8)}-1111-4111-8111-111111111111.${ext}`;
const validHead = { contentType: 'image/jpeg', sizeBytes: 1024 * 1024 };
const savedKey = async (user) =>
  (await prisma.profile.findUnique({ where: { userId: user.id } }))?.pictureKey ?? null;
// let the not-awaited delete settle
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

beforeEach(async () => {
  vi.resetAllMocks();
  storage.headObject.mockResolvedValue(validHead);
  storage.deleteObject.mockResolvedValue();
  storage.signDownload.mockResolvedValue('https://r2.test/signed-get');
  storage.signUpload.mockResolvedValue('https://r2.test/signed-put');
  await resetDb();
  const uog = await prisma.university.create({ data: { name: 'University of Gujrat' } });
  const other = await prisma.university.create({ data: { name: 'Other University' } });
  ali = await makeUser('ali@uog.edu.pk', uog.id);
  sara = await makeUser('sara@other.edu.pk', other.id);
  admin = await makeUser('admin@unispace.pk', null, 'ADMIN');
});

afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

describe('POST /api/profile/picture-upload-url', () => {
  test('a 1 MB JPG returns a URL and a key under the own prefix', async () => {
    const res = await asUpload(ali, { contentType: 'image/jpeg', sizeBytes: 1024 * 1024 });
    expect(res.status).toBe(200);
    expect(res.body.data.uploadUrl).toBe('https://r2.test/signed-put');
    expect(res.body.data.key).toMatch(new RegExp(`^profiles/${ali.id}/[0-9a-f-]{36}\\.jpg$`));
    expect(storage.signUpload).toHaveBeenCalledWith(
      expect.objectContaining({
        key: res.body.data.key,
        contentType: 'image/jpeg',
        sizeBytes: 1024 * 1024,
        expiresIn: PICTURE_RULES.uploadUrlSeconds,
      }),
    );
  });

  test.each([
    ['image/png', 'png'],
    ['image/webp', 'webp'],
  ])('%s gets the .%s extension', async (contentType, ext) => {
    const res = await asUpload(ali, { contentType, sizeBytes: 1000 });
    expect(res.body.data.key.endsWith(`.${ext}`)).toBe(true);
  });

  test('exactly 5 MB is accepted', async () => {
    const res = await asUpload(ali, {
      contentType: 'image/png',
      sizeBytes: PICTURE_RULES.maxBytes,
    });
    expect(res.status).toBe(200);
  });

  test.each([
    ['6 MB', { contentType: 'image/jpeg', sizeBytes: 6 * 1024 * 1024 }, 'sizeBytes'],
    [
      'one byte over 5 MB',
      { contentType: 'image/jpeg', sizeBytes: PICTURE_RULES.maxBytes + 1 },
      'sizeBytes',
    ],
    ['a PDF', { contentType: 'application/pdf', sizeBytes: 1000 }, 'contentType'],
    ['a GIF', { contentType: 'image/gif', sizeBytes: 1000 }, 'contentType'],
    ['size 0', { contentType: 'image/png', sizeBytes: 0 }, 'sizeBytes'],
    ['a fractional size', { contentType: 'image/png', sizeBytes: 10.5 }, 'sizeBytes'],
    ['a text size', { contentType: 'image/png', sizeBytes: '1000' }, 'sizeBytes'],
    ['no body', {}, 'contentType'],
  ])('%s is refused with 400 and nothing is signed', async (_name, body, field) => {
    const res = await asUpload(ali, body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields).toHaveProperty(field);
    expect(storage.signUpload).not.toHaveBeenCalled();
  });

  test('no cookie is 401 and the admin is 403', async () => {
    const body = { contentType: 'image/png', sizeBytes: 1000 };
    expect((await request(app).post('/api/profile/picture-upload-url').send(body)).status).toBe(
      401,
    );
    expect((await asUpload(admin, body)).status).toBe(403);
  });

  test('a signer error is logged and gives 502 STORAGE_UNAVAILABLE', async () => {
    storage.signUpload.mockRejectedValue(
      new ApiError(502, 'STORAGE_UNAVAILABLE', 'File storage is not reachable right now'),
    );
    const res = await asUpload(ali, { contentType: 'image/png', sizeBytes: 1000 });
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('STORAGE_UNAVAILABLE');
  });
});

describe('storage service failure (real service, presigner mocked)', () => {
  test.each([['signUpload'], ['signDownload']])(
    '%s logs with console.error and throws 502 STORAGE_UNAVAILABLE',
    async (fn) => {
      const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner');
      getSignedUrl.mockRejectedValue(new Error('network down'));
      const real = await vi.importActual('../src/services/storage.service.js');
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      await expect(
        real[fn]({
          key: 'profiles/x/y.jpg',
          contentType: 'image/png',
          sizeBytes: 10,
          expiresIn: 60,
        }),
      ).rejects.toMatchObject({ statusCode: 502, code: 'STORAGE_UNAVAILABLE' });
      expect(error).toHaveBeenCalledTimes(1);
      error.mockRestore();
    },
  );
});

describe('pictureKey on PUT /api/profile/me', () => {
  test('a valid, existing picture is saved and the object is checked once', async () => {
    const res = await asPut(ali, { pictureKey: keyOf(ali) });
    expect(res.status).toBe(200);
    expect(res.body.data.profile.pictureKey).toBe(keyOf(ali));
    expect(await savedKey(ali)).toBe(keyOf(ali));
    expect(storage.headObject).toHaveBeenCalledTimes(1);
    expect(storage.headObject).toHaveBeenCalledWith(keyOf(ali));
  });

  test('a key under another student prefix is 400 and nothing is saved', async () => {
    await asPut(ali, { bio: 'before' });
    const res = await asPut(ali, { bio: 'after', pictureKey: keyOf(sara) });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields).toHaveProperty('pictureKey');
    expect(storage.headObject).not.toHaveBeenCalled();
    expect((await prisma.profile.findUnique({ where: { userId: ali.id } })).bio).toBe('before');
  });

  test.each([
    ['a different folder', (u) => `avatars/${u.id}/11111111-1111-4111-8111-111111111111.jpg`],
    ['a path trick', (u) => `profiles/${u.id}/../${'x'.repeat(10)}.jpg`],
    ['a wrong extension', (u) => `profiles/${u.id}/11111111-1111-4111-8111-111111111111.pdf`],
    ['no file name', (u) => `profiles/${u.id}/`],
    ['36 dashes instead of a UUID', (u) => `profiles/${u.id}/${'-'.repeat(36)}.jpg`],
  ])('%s is refused', async (_name, make) => {
    const res = await asPut(ali, { pictureKey: make(ali) });
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toHaveProperty('pictureKey');
    expect(storage.headObject).not.toHaveBeenCalled();
  });

  test.each([
    ['is missing from R2', null],
    ['is 6 MB', { contentType: 'image/jpeg', sizeBytes: 6 * 1024 * 1024 }],
    ['is a PDF', { contentType: 'application/pdf', sizeBytes: 1000 }],
  ])('an object that %s gives 400 and the profile is unchanged', async (_name, head) => {
    await asPut(ali, { bio: 'before', pictureKey: keyOf(ali, 1) });
    storage.headObject.mockResolvedValue(head);
    const res = await asPut(ali, { bio: 'after', pictureKey: keyOf(ali, 2) });
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toHaveProperty('pictureKey');
    const profile = await prisma.profile.findUnique({ where: { userId: ali.id } });
    expect(profile.bio).toBe('before');
    expect(profile.pictureKey).toBe(keyOf(ali, 1));
    await settle();
    expect(storage.deleteObject).not.toHaveBeenCalled();
  });

  test('an unchanged key makes no HEAD call and no delete', async () => {
    await asPut(ali, { pictureKey: keyOf(ali) });
    storage.headObject.mockClear();
    const res = await asPut(ali, { pictureKey: keyOf(ali), bio: 'again' });
    expect(res.status).toBe(200);
    expect(storage.headObject).not.toHaveBeenCalled();
    await settle();
    expect(storage.deleteObject).not.toHaveBeenCalled();
  });

  test('a key that another tab replaced after the unchanged-key check is refused, not saved unchecked', async () => {
    // Tab B sends K1. At its pre-check K1 is the saved key, so HEAD is skipped. Before B takes the lock,
    // tab A commits K2 (and would delete K1's object). B must not save K1 without a HEAD check.
    await asPut(ali, { bio: 'before', pictureKey: keyOf(ali, 1) });
    storage.headObject.mockClear();
    const original = prisma.$transaction.bind(prisma);
    const spy = vi.spyOn(prisma, '$transaction').mockImplementationOnce(async (fn, options) => {
      await prisma.profile.update({
        where: { userId: ali.id },
        data: { pictureKey: keyOf(ali, 2) },
      });
      return original(fn, options);
    });

    const res = await asPut(ali, { bio: 'after', pictureKey: keyOf(ali, 1) });
    spy.mockRestore();

    expect(res.status).toBe(400);
    expect(res.body.error.fields).toHaveProperty('pictureKey');
    expect(storage.headObject).not.toHaveBeenCalled();
    const profile = await prisma.profile.findUnique({ where: { userId: ali.id } });
    expect(profile.pictureKey).toBe(keyOf(ali, 2));
    expect(profile.bio).toBe('before');
    await settle();
    expect(storage.deleteObject).not.toHaveBeenCalled();
  });

  test('a HEAD network error gives 502 STORAGE_UNAVAILABLE and saves nothing', async () => {
    storage.headObject.mockRejectedValue(
      new ApiError(502, 'STORAGE_UNAVAILABLE', 'File storage is not reachable right now'),
    );
    const res = await asPut(ali, { bio: 'x', pictureKey: keyOf(ali) });
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('STORAGE_UNAVAILABLE');
    expect(await prisma.profile.count()).toBe(0);
  });
});

describe('the save is scoped to the token university (decision A6)', () => {
  test('a token with the right user but another universityId changes nothing', async () => {
    await asPut(ali, { bio: 'before' });
    const stranger = { ...ali, universityId: sara.universityId };
    const res = await asPut(stranger, { bio: 'hijacked', pictureKey: keyOf(ali, 1) });
    expect(res.status).toBe(404);
    const profile = await prisma.profile.findUnique({ where: { userId: ali.id } });
    expect(profile.bio).toBe('before');
    expect(profile.pictureKey).toBeNull();
    expect(profile.universityId).toBe(ali.universityId);
  });
});

describe('old picture cleanup', () => {
  test('replacing the picture deletes the old object once, after the save', async () => {
    await asPut(ali, { pictureKey: keyOf(ali, 1) });
    const res = await asPut(ali, { pictureKey: keyOf(ali, 2) });
    expect(res.status).toBe(200);
    await settle();
    expect(storage.deleteObject).toHaveBeenCalledTimes(1);
    expect(storage.deleteObject).toHaveBeenCalledWith(keyOf(ali, 1));
    expect(await savedKey(ali)).toBe(keyOf(ali, 2));
  });

  test('removing the picture deletes the old object once', async () => {
    await asPut(ali, { pictureKey: keyOf(ali, 1) });
    const res = await asPut(ali, { pictureKey: null });
    expect(res.status).toBe(200);
    expect(res.body.data.profile.pictureKey).toBeNull();
    await settle();
    expect(storage.deleteObject).toHaveBeenCalledTimes(1);
    expect(storage.deleteObject).toHaveBeenCalledWith(keyOf(ali, 1));
  });

  test('the first picture deletes nothing', async () => {
    await asPut(ali, { pictureKey: keyOf(ali, 1) });
    await settle();
    expect(storage.deleteObject).not.toHaveBeenCalled();
  });

  test('a failed save (unknown course) deletes nothing', async () => {
    await asPut(ali, { pictureKey: keyOf(ali, 1) });
    const res = await asPut(ali, {
      pictureKey: keyOf(ali, 2),
      courseIds: ['99999999-9999-4999-8999-999999999999'],
    });
    expect(res.status).toBe(404);
    await settle();
    expect(storage.deleteObject).not.toHaveBeenCalled();
    expect(await savedKey(ali)).toBe(keyOf(ali, 1));
  });

  test('a delete error is logged and the save is still 200', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    await asPut(ali, { pictureKey: keyOf(ali, 1) });
    storage.deleteObject.mockRejectedValue(new Error('R2 down'));
    const res = await asPut(ali, { pictureKey: keyOf(ali, 2) });
    expect(res.status).toBe(200);
    await settle();
    expect(error).toHaveBeenCalled();
    expect(await savedKey(ali)).toBe(keyOf(ali, 2));
    error.mockRestore();
  });
});

describe('pictureUrl on GET', () => {
  test('is a signed URL when there is a picture, signed for the saved key', async () => {
    await asPut(ali, { pictureKey: keyOf(ali) });
    const res = await asGet(ali);
    expect(res.body.data.profile.pictureUrl).toBe('https://r2.test/signed-get');
    expect(storage.signDownload).toHaveBeenCalledWith({
      key: keyOf(ali),
      expiresIn: PICTURE_RULES.downloadUrlSeconds,
    });
  });

  test('is null with no picture, and nothing is signed', async () => {
    const res = await asGet(ali);
    expect(res.body.data.profile.pictureUrl).toBeNull();
    expect(storage.signDownload).not.toHaveBeenCalled();
  });

  test('is null, and the profile still loads, when signing fails', async () => {
    await asPut(ali, { pictureKey: keyOf(ali), bio: 'hello' });
    storage.signDownload.mockRejectedValue(new Error('no signer'));
    const res = await asGet(ali);
    expect(res.status).toBe(200);
    expect(res.body.data.profile.bio).toBe('hello');
    expect(res.body.data.profile.pictureUrl).toBeNull();
  });
});
