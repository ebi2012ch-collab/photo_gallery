const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');

const BASE_URL = process.env.API_BASE_URL || 'http://127.0.0.1:5000';
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

async function jsonRequest(path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function uploadPhoto(token, { title, isPublic = true }) {
  const form = new FormData();
  form.append('photo', new Blob([PNG_1X1], { type: 'image/png' }), 'test.png');
  form.append('title', title);
  form.append('isPublic', String(isPublic));

  const res = await fetch(`${BASE_URL}/api/photos`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

describe('Photo Gallery API Integration Tests', () => {
  const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const userA = {
    username: `testa_${suffix}`,
    email: `testa_${suffix}@example.com`,
    password: 'Password123!',
    fullName: 'Test User A'
  };
  const userB = {
    username: `testb_${suffix}`,
    email: `testb_${suffix}@example.com`,
    password: 'Password123!',
    fullName: 'Test User B'
  };

  let tokenA;
  let tokenB;
  let publicPhotoId;
  let privatePhotoId;
  let albumId;
  let commentId;

  after(async () => {
    if (tokenA && publicPhotoId) {
      await jsonRequest(`/api/photos/${publicPhotoId}`, { method: 'DELETE', token: tokenA });
    }
    if (tokenA && privatePhotoId) {
      await jsonRequest(`/api/photos/${privatePhotoId}`, { method: 'DELETE', token: tokenA });
    }
    if (tokenA && albumId) {
      await jsonRequest(`/api/albums/${albumId}`, { method: 'DELETE', token: tokenA });
    }
  });

  it('GET /api/health returns OK', async () => {
    const { status, data } = await jsonRequest('/api/health');
    assert.equal(status, 200);
    assert.equal(data.status, 'OK');
  });

  it('registers, logs in, and validates /api/auth/me', async () => {
    const regA = await jsonRequest('/api/auth/register', { method: 'POST', body: userA });
    assert.equal(regA.status, 201);
    assert.ok(regA.data.token);
    tokenA = regA.data.token;

    const regB = await jsonRequest('/api/auth/register', { method: 'POST', body: userB });
    assert.equal(regB.status, 201);
    tokenB = regB.data.token;

    const badLogin = await jsonRequest('/api/auth/login', {
      method: 'POST',
      body: { email: userA.email, password: 'WrongPassword' }
    });
    assert.equal(badLogin.status, 401);

    const goodLogin = await jsonRequest('/api/auth/login', {
      method: 'POST',
      body: { email: userA.email, password: userA.password }
    });
    assert.equal(goodLogin.status, 200);
    assert.ok(goodLogin.data.token);

    const unauthMe = await jsonRequest('/api/auth/me');
    assert.equal(unauthMe.status, 401);

    const me = await jsonRequest('/api/auth/me', { token: tokenA });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.email, userA.email);
  });

  it('supports Photos CRUD and enforces search privacy', async () => {
    const pubUpload = await uploadPhoto(tokenA, { title: `Public_${suffix}`, isPublic: true });
    assert.equal(pubUpload.status, 201);
    publicPhotoId = pubUpload.data.photo.id;

    const privUpload = await uploadPhoto(tokenA, { title: `Private_${suffix}`, isPublic: false });
    assert.equal(privUpload.status, 201);
    privatePhotoId = privUpload.data.photo.id;

    const searchPrivAsB = await jsonRequest(`/api/photos?search=Private_${suffix}`, { token: tokenB });
    assert.equal(searchPrivAsB.status, 200);
    assert.equal(searchPrivAsB.data.photos.length, 0);

    const searchPubAsB = await jsonRequest(`/api/photos?search=Public_${suffix}`, { token: tokenB });
    assert.equal(searchPubAsB.status, 200);
    assert.equal(searchPubAsB.data.photos.length, 1);

    const forbidUpdate = await jsonRequest(`/api/photos/${publicPhotoId}`, {
      method: 'PUT',
      token: tokenB,
      body: { title: 'Hacked' }
    });
    assert.equal(forbidUpdate.status, 403);

    const updated = await jsonRequest(`/api/photos/${publicPhotoId}`, {
      method: 'PUT',
      token: tokenA,
      body: { title: `UpdatedPublic_${suffix}` }
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.photo.title, `UpdatedPublic_${suffix}`);
    assert.match(updated.data.photo.filepath, /^https?:\/\//);
  });

  it('supports Albums CRUD and photo assignment', async () => {
    const created = await jsonRequest('/api/albums', {
      method: 'POST',
      token: tokenA,
      body: { name: `Album_${suffix}`, description: 'Test album', isPublic: true }
    });
    assert.equal(created.status, 201);
    albumId = created.data.album.id;

    const added = await jsonRequest(`/api/albums/${albumId}/photos/${publicPhotoId}`, {
      method: 'POST',
      token: tokenA
    });
    assert.equal(added.status, 200);

    const updated = await jsonRequest(`/api/albums/${albumId}`, {
      method: 'PUT',
      token: tokenA,
      body: { name: `UpdatedAlbum_${suffix}`, coverPhotoId: publicPhotoId }
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.album.name, `UpdatedAlbum_${suffix}`);
    assert.match(updated.data.album.coverPhoto.filepath, /^https?:\/\//);

    const fetched = await jsonRequest(`/api/albums/${albumId}`, { token: tokenB });
    assert.equal(fetched.status, 200);
    assert.equal(fetched.data.album.photos.length, 1);

    const removed = await jsonRequest(`/api/albums/${albumId}/photos/${publicPhotoId}`, {
      method: 'DELETE',
      token: tokenA
    });
    assert.equal(removed.status, 200);
  });

  it('supports Comments CRUD with ownership checks', async () => {
    const created = await jsonRequest(`/api/comments/photo/${publicPhotoId}`, {
      method: 'POST',
      token: tokenB,
      body: { content: 'Great shot!' }
    });
    assert.equal(created.status, 201);
    commentId = created.data.comment.id;

    const listed = await jsonRequest(`/api/comments/photo/${publicPhotoId}`, { token: tokenA });
    assert.equal(listed.status, 200);
    assert.equal(listed.data.comments.length, 1);
    assert.equal(listed.data.comments[0].content, 'Great shot!');

    const forbidEdit = await jsonRequest(`/api/comments/${commentId}`, {
      method: 'PUT',
      token: tokenA,
      body: { content: 'Edited by non-author' }
    });
    assert.equal(forbidEdit.status, 403);

    const updated = await jsonRequest(`/api/comments/${commentId}`, {
      method: 'PUT',
      token: tokenB,
      body: { content: 'Updated comment!' }
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.comment.content, 'Updated comment!');

    const deleted = await jsonRequest(`/api/comments/${commentId}`, {
      method: 'DELETE',
      token: tokenB
    });
    assert.equal(deleted.status, 200);
  });

  it('supports Cloudy folders, multi-file upload, bin/restore, and real storage summary', async () => {
    const foldersRes = await jsonRequest('/api/folders', { token: tokenA });
    assert.equal(foldersRes.status, 200);
    assert.ok(foldersRes.data.folders.length >= 5);
    const mediaFolder = foldersRes.data.folders.find((f) => f.name === 'Media');
    assert.ok(mediaFolder);

    const createdFolder = await jsonRequest('/api/folders', {
      method: 'POST',
      token: tokenA,
      body: { name: `ProjectDocs_${suffix}` }
    });
    assert.equal(createdFolder.status, 201);
    const customFolderId = createdFolder.data.folder.id;

    // Multi-file upload (1 PNG + 1 PDF)
    const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');
    const form = new FormData();
    form.append('files', new Blob([PNG_1X1], { type: 'image/png' }), 'shot.png');
    form.append('files', new Blob([pdfBytes], { type: 'application/pdf' }), 'report.pdf');
    form.append('folderId', String(customFolderId));

    const uploadRes = await fetch(`${BASE_URL}/api/files/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: form
    });
    const uploadData = await uploadRes.json();
    assert.equal(uploadRes.status, 201);
    assert.equal(uploadData.files.length, 2);

    const uploadedIds = uploadData.files.map((f) => f.id);
    const expectedBytes = PNG_1X1.length + pdfBytes.length;

    // Check real storage summary includes uploaded bytes
    const storageRes = await jsonRequest('/api/storage/summary', { token: tokenA });
    assert.equal(storageRes.status, 200);
    assert.ok(storageRes.data.usedBytes >= expectedBytes);
    assert.ok(storageRes.data.categories.document.count >= 1);

    // Toggle favorite and rename first uploaded file
    const patched = await jsonRequest(`/api/files/${uploadedIds[0]}`, {
      method: 'PATCH',
      token: tokenA,
      body: { isFavorite: true, originalName: 'renamed-shot.png' }
    });
    assert.equal(patched.status, 200);
    assert.equal(patched.data.file.isFavorite, true);
    assert.equal(patched.data.file.displayName, 'renamed-shot.png');

    // Move to Bin -> Restore -> Permanent Delete
    const softDel = await jsonRequest(`/api/files/${uploadedIds[0]}`, {
      method: 'DELETE',
      token: tokenA
    });
    assert.equal(softDel.status, 200);

    const binList = await jsonRequest('/api/files?bin=true', { token: tokenA });
    assert.equal(binList.status, 200);
    assert.ok(binList.data.files.some((f) => f.id === uploadedIds[0]));

    const restored = await jsonRequest(`/api/files/${uploadedIds[0]}/restore`, {
      method: 'POST',
      token: tokenA
    });
    assert.equal(restored.status, 200);

    // Cleanup uploaded files & custom folder
    for (const id of uploadedIds) {
      await jsonRequest(`/api/files/${id}?permanent=true`, { method: 'DELETE', token: tokenA });
    }
    await jsonRequest(`/api/folders/${customFolderId}`, { method: 'DELETE', token: tokenA });
  });
});
