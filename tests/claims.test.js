import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewMessage } from '../src/utils/claims.js';
test('review results have safe messages', () => {
  assert.match(reviewMessage('already_approved'), /already approved/);
  assert.match(reviewMessage('<raw db error>'), /Something went wrong/);
});
