import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePhone, buildWhatsAppUrl } from '../src/utils/phone.js';
import { findMatches, scoreMatch } from '../src/utils/matching.js';

test('phone numbers are normalised for wa.me', () => {
  for (const input of ['+91 98765 43210', '9876543210', '098765-43210', '+91 (0) 98765 43210', '0091 9876543210']) {
    assert.equal(normalizePhone(input), '919876543210', input);
  }
  assert.equal(normalizePhone('+44 7911 123456'), '447911123456');
  for (const bad of ['', '+91 ', '12345', '+91 12345 67890', 'call me', '+91 98765 4321x']) {
    assert.equal(normalizePhone(bad), null, bad);
  }
});

test('WhatsApp link encodes the message', () => {
  const url = buildWhatsAppUrl('919876543210', { type: 'found', title: 'Keys & "tag" #2' });
  assert.ok(url.startsWith('https://wa.me/919876543210?text='));
  assert.ok(new URL(url).searchParams.get('text').includes('Keys & "tag" #2'));
});

const base = { status: 'open', category: 'Accessories', location: 'Main Library', item_date: '2026-12-20' };
const lost = { ...base, id: 'l', type: 'lost', title: 'Black wallet', description: 'Leather wallet with a metro card' };
const found = (over) => ({ ...base, id: 'f', type: 'found', title: 'Wallet, black', description: 'Has a metro card inside', ...over });

test('a similar item scores high', () => assert.ok(scoreMatch(lost, found()).score >= 75));

test('unrelated, returned and lost items are never suggested', () => {
  const candidates = [
    found({ id: '1', title: 'Black umbrella', description: 'Folding, black handle' }),
    found({ id: '2', status: 'returned' }),
    found({ id: '3', type: 'lost' }),
  ];
  assert.deepEqual(findMatches(lost, candidates), []);
});

test('best match comes first; items found before the loss score lower', () => {
  const [first, second] = findMatches(lost, [found({ id: 'old', item_date: '2026-11-01' }), found({ id: 'new' })]);
  assert.equal(first.item.id, 'new');
  assert.ok(second.score < first.score);
});
