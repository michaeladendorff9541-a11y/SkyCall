import test from 'node:test';
import assert from 'node:assert/strict';
import { DISCOVER_CATEGORIES, DISCOVER_STATUSES, filterDiscoverItems, normalizeDiscoverItem, validateDiscoverItem } from '../src/discover.js';

test('normalizes Discover item fields without changing their meaning', () => {
  assert.deepEqual(normalizeDiscoverItem({
    title: '  Dune: Messiah  ',
    item_type: 'MOVIE',
    source_url: ' https://example.com/movie ',
    country_code: 'za',
  }), {
    title: 'Dune: Messiah',
    item_type: 'movie',
    description: '',
    source_url: 'https://example.com/movie',
    release_date: null,
    availability_state: 'unknown',
    availability_note: '',
    country_code: 'ZA',
  });
});

test('accepts each supported category and availability state', () => {
  for (const item_type of DISCOVER_CATEGORIES) {
    for (const availability_state of DISCOVER_STATUSES) {
      const result = validateDiscoverItem({ title: 'Example', item_type, availability_state });
      assert.equal(result.valid, true, JSON.stringify(result.errors));
    }
  }
});

test('rejects missing or oversized titles and invalid categories', () => {
  assert.equal(validateDiscoverItem({ title: '   ' }).errors.title, 'Add a name for the item.');
  assert.match(validateDiscoverItem({ title: 'x'.repeat(161) }).errors.title, /160 characters/);
  assert.ok(validateDiscoverItem({ title: 'Example', item_type: 'person' }).errors.item_type);
});

test('accepts secure HTTPS links and rejects insecure or malformed links', () => {
  assert.equal(validateDiscoverItem({ title: 'Example', source_url: 'https://example.com/item' }).valid, true);
  assert.ok(validateDiscoverItem({ title: 'Example', source_url: 'http://example.com/item' }).errors.source_url);
  assert.ok(validateDiscoverItem({ title: 'Example', source_url: 'javascript:alert(1)' }).errors.source_url);
  assert.ok(validateDiscoverItem({ title: 'Example', source_url: 'not a url' }).errors.source_url);
});

test('rejects impossible calendar dates and URLs containing embedded credentials', () => {
  assert.ok(validateDiscoverItem({ title: 'Example', release_date: '2027-02-29' }).errors.release_date);
  assert.ok(validateDiscoverItem({ title: 'Example', source_url: 'https://user:password@example.com/item' }).errors.source_url);
});

test('filters saved items by category and case-insensitive text', () => {
  const items = [
    { title: 'Dune Messiah', item_type: 'movie', description: 'Science fiction' },
    { title: 'The Hobbit', item_type: 'book', description: 'Fantasy novel' },
    { title: 'Headphones', item_type: 'product', description: 'Wireless audio' },
  ];
  assert.deepEqual(filterDiscoverItems(items, '  SCIENCE ', 'movie'), [items[0]]);
  assert.deepEqual(filterDiscoverItems(items, '', 'book'), [items[1]]);
  assert.equal(filterDiscoverItems(items, 'not here').length, 0);
});
