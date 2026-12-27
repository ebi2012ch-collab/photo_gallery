const test = require('node:test');
const assert = require('node:assert/strict');
const { getThumbnailKey } = require('./index');

test('creates a thumbnail key outside the source location', () => {
  assert.equal(
    getThumbnailKey('uploads/summer/photo.jpg'),
    'thumbnails/uploads/summer/photo-thumbnail.jpg'
  );
});

test('handles an object key without a directory', () => {
  assert.equal(
    getThumbnailKey('photo.png'),
    'thumbnails/photo-thumbnail.jpg'
  );
});
