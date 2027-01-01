import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeMessagesById, normalizeSearchTerm } from '../src/interaction.js';

test('normalizes search terms for forgiving local search', () => {
  assert.equal(normalizeSearchTerm('  Wireless   HEADPHONES  '), 'wireless headphones');
  assert.equal(normalizeSearchTerm('Ｃａｍｅｒａ'), 'camera');
  assert.equal(normalizeSearchTerm(null), '');
});

test('merges realtime messages without duplicates and keeps chronological order', () => {
  const first = { id: 'a', body: 'first', created_at: '2027-01-01T10:00:00Z' };
  const second = { id: 'b', body: 'second', created_at: '2027-01-01T10:02:00Z' };
  const updatedSecond = { ...second, body: 'second (canonical)' };
  const earlier = { id: 'c', body: 'earlier', created_at: '2027-01-01T09:59:00Z' };
  assert.deepEqual(
    mergeMessagesById([first, second], [updatedSecond, earlier, first]),
    [earlier, first, updatedSecond]
  );
});

test('ignores malformed realtime entries without an id', () => {
  assert.deepEqual(mergeMessagesById([], [{ body: 'not a persisted message' }]), []);
});
