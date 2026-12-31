import Fuse from 'fuse.js';

export function normalizeText(str = '') {
  return String(str)
    .toLowerCase()
    .replace(/\b(private limited|pvt\.?\s*ltd\.?|limited|ltd\.?|llp)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function createSearchIndex(companies) {
  return new Fuse(companies, {
    includeScore: true,
    ignoreLocation: true,
    threshold: 0.36,
    minMatchCharLength: 2,
    keys: [
      { name: 'company_number', weight: 0.35 },
      { name: 'name', weight: 0.35 },
      { name: 'old_name', weight: 0.2 },
      { name: 'norm_name', weight: 0.1 },
    ],
  });
}

export function searchCompanies({
  companies,
  fuse,
  query,
  stateFilter,
  statusFilter,
}) {
  const trimmed = String(query || '').trim().slice(0, 140);
  const lowerQuery = trimmed.toLowerCase();
  const normQuery = normalizeText(trimmed);
  const upperQuery = trimmed.toUpperCase().replace(/\s+/g, '');

  let candidates;

  if (!trimmed) {
    candidates = companies.map((item) => ({
      item,
      score: 0,
      matchReason: null,
    }));
  } else {
    const exactCin = companies.filter(
      (c) => String(c.company_number || '').toUpperCase() === upperQuery
    );

    if (exactCin.length > 0) {
      candidates = exactCin.map((item) => ({
        item,
        score: 0,
        matchReason: 'Exact company number match',
      }));
    } else {
      const results = fuse.search(trimmed);
      const normResults = normQuery ? fuse.search(normQuery) : [];

      const merged = new Map();
      for (const r of [...results, ...normResults]) {
        const key = String(r.item.company_number || r.item.name);
        const prev = merged.get(key);
        if (!prev || r.score < prev.score) {
          merged.set(key, r);
        }
      }

      candidates = Array.from(merged.values())
        .map(({ item, score }) => {
          let matchReason = 'Fuzzy match';
          let adjustedScore = score ?? 1;

          const cinUpper = String(item.company_number || '').toUpperCase();
          const numMatch = upperQuery.length >= 4 && cinUpper.includes(upperQuery);

          const oldNameStr = String(item.old_name || '');
          const oldMatch =
            Boolean(oldNameStr) &&
            (oldNameStr.toLowerCase().includes(lowerQuery) ||
              (normQuery && normalizeText(oldNameStr).includes(normQuery)));

          const nameStr = String(item.name || '');
          const nameMatch =
            Boolean(nameStr) &&
            (nameStr.toLowerCase().includes(lowerQuery) ||
              (normQuery && normalizeText(nameStr).includes(normQuery)));

          if (numMatch) {
            matchReason = 'Company number match';
            adjustedScore *= 0.25;
          } else if (oldMatch) {
            matchReason = `Former name: ${oldNameStr}`;
            adjustedScore *= 0.35;
          } else if (nameMatch) {
            matchReason = 'Name match';
            adjustedScore *= 0.4;
          }

          return { item, score: adjustedScore, matchReason };
        })
        .sort((a, b) => a.score - b.score);
    }
  }

  return candidates.filter(({ item }) => {
    if (stateFilter !== 'ALL' && item.state !== stateFilter) return false;
    if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
    return true;
  });
}