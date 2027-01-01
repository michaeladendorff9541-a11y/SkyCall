export const DISCOVER_CATEGORIES = Object.freeze([
  'product',
  'book',
  'movie',
  'series',
  'game',
  'event',
  'place',
  'other',
]);

export const DISCOVER_STATUSES = Object.freeze([
  'unknown',
  'upcoming',
  'available',
  'unavailable',
  'delayed',
]);

export function normalizeDiscoverItem(input = {}) {
  return {
    title: String(input.title ?? '').trim(),
    item_type: String(input.item_type ?? 'other').trim().toLowerCase(),
    description: String(input.description ?? '').trim(),
    source_url: String(input.source_url ?? '').trim(),
    release_date: input.release_date ? String(input.release_date) : null,
    availability_state: String(input.availability_state ?? 'unknown').trim().toLowerCase(),
    availability_note: String(input.availability_note ?? '').trim(),
    country_code: String(input.country_code ?? 'ZA').trim().toUpperCase(),
  };
}

export function validateDiscoverItem(input = {}) {
  const item = normalizeDiscoverItem(input);
  const errors = {};

  if (!item.title) errors.title = 'Add a name for the item.';
  else if (item.title.length > 160) errors.title = 'Keep the name to 160 characters or fewer.';

  if (!DISCOVER_CATEGORIES.includes(item.item_type)) {
    errors.item_type = 'Choose a supported category.';
  }

  if (!DISCOVER_STATUSES.includes(item.availability_state)) {
    errors.availability_state = 'Choose a supported availability status.';
  }

  if (item.description.length > 2000) errors.description = 'Keep the description to 2,000 characters or fewer.';
  if (item.availability_note.length > 500) errors.availability_note = 'Keep the availability note to 500 characters or fewer.';

  if (item.source_url) {
    try {
      const parsed = new URL(item.source_url);
      if (parsed.protocol !== 'https:') errors.source_url = 'Use a secure HTTPS link.';
      else if (parsed.username || parsed.password) errors.source_url = 'Remove embedded login details from the link.';
      else if (item.source_url.length > 2048) errors.source_url = 'Keep the link to 2,048 characters or fewer.';
    } catch {
      errors.source_url = 'Enter a valid HTTPS link.';
    }
  }

  if (item.release_date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(item.release_date)) {
      errors.release_date = 'Enter a valid release date.';
    } else {
      const [year, month, day] = item.release_date.split('-').map(Number);
      const date = new Date(Date.UTC(year, month - 1, day));
      if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
        errors.release_date = 'Enter a valid release date.';
      }
    }
  }

  if (item.country_code && !/^[A-Z]{2}$/.test(item.country_code)) {
    errors.country_code = 'Choose a valid two-letter country code.';
  }

  return { valid: Object.keys(errors).length === 0, errors, value: item };
}

export function filterDiscoverItems(items, query = '', category = 'all') {
  const term = String(query ?? '').trim().toLocaleLowerCase();
  return (Array.isArray(items) ? items : []).filter(item => {
    const matchesCategory = category === 'all' || item.item_type === category;
    const haystack = [item.title, item.description, item.availability_note, item.item_type]
      .filter(Boolean).join(' ').toLocaleLowerCase();
    return matchesCategory && (!term || haystack.includes(term));
  });
}
