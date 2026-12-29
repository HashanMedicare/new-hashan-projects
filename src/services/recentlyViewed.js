const STORAGE_KEY = 'hp_recent_v1';
const MAX_ITEMS = 8;

export function getRecentSlugs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed.filter((s) => typeof s === 'string') : [];
  } catch {
    return [];
  }
}

export function recordRecentSlug(slug) {
  if (!slug || typeof slug !== 'string') return;
  try {
    const next = [slug, ...getRecentSlugs().filter((s) => s !== slug)].slice(0, MAX_ITEMS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
