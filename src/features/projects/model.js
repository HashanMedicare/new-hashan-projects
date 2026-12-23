import { siteInfo } from '../../data/siteInfo.js';

const text = (value) => typeof value === 'string' && value.trim().length > 0;
const listFields = ['images', 'features', 'objectives', 'applications', 'components', 'deliverables'];

// Apply the same publication rules at build time and when reading the catalogue.
export function published(records) {
  if (!Array.isArray(records)) throw Error('Invalid project data');
  const ids = new Set();
  const slugs = new Set();
  return records
    .filter((row) => row?.verifiedByClient === true)
    .map((row) => {
      const { id, slug, title, description, category, field, availability, priceINR } = row;
      if (
        !text(id) ||
        !text(title) ||
        !text(slug) ||
        !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) ||
        slug === 'custom' ||
        ids.has(id) ||
        slugs.has(slug) ||
        [description, category, field, availability].some((v) => v != null && !text(v)) ||
        (priceINR != null && (!Number.isFinite(priceINR) || priceINR < 0))
      ) {
        throw Error('Invalid or duplicate verified project');
      }
      const project = {
        id,
        slug,
        title,
        category,
        field,
        description,
        availability,
        priceINR,
        verifiedByClient: true,
      };
      for (const key of listFields) {
        const items = row[key] ?? [];
        if (!Array.isArray(items) || !items.every(text)) throw Error('Invalid project field ' + key);
        project[key] = items;
      }
      if (!project.images.every((url) => /^\/(?!\/)[\w./-]+$/.test(url) && !url.includes('..'))) {
        throw Error('Use local project images');
      }
      ids.add(id);
      slugs.add(slug);
      return project;
    });
}

export function filterProjects(projects, query, category, field = '', application = '') {
  const needle = query.trim().toLowerCase();
  return projects.filter(
    (p) =>
      (!category || p.category === category) &&
      (!field || p.field === field) &&
      (!application || p.applications.includes(application)) &&
      [p.title, p.field, p.category, p.description, ...p.features, ...p.applications]
        .join(' ')
        .toLowerCase()
        .includes(needle),
  );
}

// A stable reference for enquiries and future server-priced order lines.
export function itemRef(kind, item) {
  return { kind, id: item.id, quantity: 1, name: kind === 'project' ? item.title : item.name };
}

export function emailLink(subject, body) {
  return (
    'mailto:' +
    siteInfo.email +
    '?subject=' +
    encodeURIComponent(subject) +
    '&body=' +
    encodeURIComponent(body)
  );
}
