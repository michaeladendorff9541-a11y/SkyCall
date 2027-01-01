import test from 'node:test';
import assert from 'node:assert/strict';
import { retailerLinks } from '../src/retailerLinks.js';

test('South African retailer searches carry the encoded query to each retailer', () => {
  const links = retailerLinks('ZA', 'wireless headphones & case');
  assert.deepEqual(links.map(({ name }) => name), ['Takealot', 'Makro', 'Amazon South Africa']);
  assert.equal(links[0].href, 'https://www.takealot.com/all?qsearch=wireless%20headphones%20%26%20case');
  assert.equal(links[1].href, 'https://www.makro.co.za/search?q=wireless%20headphones%20%26%20case');
  assert.equal(links[2].href, 'https://www.amazon.co.za/s?k=wireless%20headphones%20%26%20case');
});

test('search terms are trimmed and blank queries stay harmless', () => {
  assert.equal(retailerLinks('ZA', '  kettle  ')[0].href, 'https://www.takealot.com/all?qsearch=kettle');
  assert.equal(retailerLinks('ZA', '')[0].href, 'https://www.takealot.com/all?qsearch=');
});

test('India and Australia retailer lists remain unchanged', () => {
  assert.deepEqual(retailerLinks('IN', 'lamp').map(({ name }) => name), ['Amazon India', 'Flipkart']);
  assert.deepEqual(retailerLinks('AU', 'lamp').map(({ name }) => name), ['Amazon Australia', 'eBay Australia', 'JB Hi-Fi']);
});

test('unknown country safely falls back to India', () => {
  assert.equal(retailerLinks('XX', 'lamp')[0].href, 'https://www.amazon.in/s?k=lamp');
});
