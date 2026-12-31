import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, FolderKanban, Plus, Search, Trash2 } from 'lucide-react';
import { apiUrl } from '../../lib/apiBase';
import { adminFetch } from '../../lib/adminAuth';
import { products as baseProducts } from '../../data/products';
import { getStockBadgeInfo, mergeLiveProduct, useLiveCatalogState } from '../../services/liveCatalog';

const DRONE_SUBCATEGORIES_PRESET = [
  'Drone frames',
  'Brushless motors',
  'Electronic speed controllers (ESCs)',
  'Propellers',
  'Flight controllers',
  'Batteries and chargers',
  'Transmitters and receivers',
  'Cameras and FPV equipment',
  'Sensors and GPS modules',
  'Drone kits and accessories',
];

function toSlug(v) {
  return String(v || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function ProjectCategoriesPanel({ isLiveMongo }) {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  // Category Form State
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catImage, setCatImage] = useState('');
  const [catVisible, setCatVisible] = useState(true);
  const [catSortOrder, setCatSortOrder] = useState(0);
  const [subLines, setSubLines] = useState('');

  // Product Assignment State
  const [productQuery, setProductQuery] = useState('');
  const [assignCatSlug, setAssignCatSlug] = useState('');
  const [assignSubSlug, setAssignSubSlug] = useState('');

  const { liveMap, liveStatus } = useLiveCatalogState();

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/project-categories?includeHidden=1'));
      const data = await res.json();
      const list = Array.isArray(data.categories) ? data.categories : [];
      setCategories(list);
      if (list.length > 0 && !assignCatSlug) {
        setAssignCatSlug(list[0].slug);
      }
      setError('');
    } catch {
      setError('Failed to load project categories.');
    } finally {
      setLoading(false);
    }
  }, [assignCatSlug]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  function loadCategoryIntoForm(cat) {
    setCatName(cat.name || '');
    setCatSlug(cat.slug || '');
    setCatDesc(cat.description || '');
    setCatImage(cat.image || '');
    setCatVisible(cat.visible !== false);
    setCatSortOrder(cat.sortOrder ?? 0);
    setSubLines((cat.subcategories || []).map((s) => s.name).join('\n'));
  }

  function applyDronePreset() {
    setCatName('Drone Projects');
    setCatSlug('drone-projects');
    setCatDesc(
      'Components, motors, flight controllers, sensors, and accessories for multirotor and drone builds.'
    );
    setCatVisible(true);
    setSubLines(DRONE_SUBCATEGORIES_PRESET.join('\n'));
  }

  async function handleSaveCategory(e) {
    e.preventDefault();
    if (!isLiveMongo) {
      setError('MongoDB API is offline on this host.');
      return;
    }
    const name = catName.trim();
    const slug = toSlug(catSlug || name);
    if (!name || !slug) {
      setError('Category name and valid slug are required.');
      return;
    }
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const subcategories = subLines
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((subName, idx) => ({ name: subName, slug: toSlug(subName), sortOrder: idx }));

      const res = await adminFetch('/api/project-categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          slug,
          description: catDesc.trim(),
          image: catImage.trim() || null,
          visible: catVisible,
          sortOrder: Number(catSortOrder) || 0,
          subcategories,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save category.');
      setFeedback(`Saved project category "${name}".`);
      setAssignCatSlug(slug);
      await loadCategories();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleVisibility(cat) {
    setBusy(true);
    setError('');
    try {
      const res = await adminFetch('/api/project-categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...cat, visible: !(cat.visible !== false) }),
      });
      if (!res.ok) throw new Error('Failed to update visibility.');
      await loadCategories();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteCategory(slug) {
    setBusy(true);
    setError('');
    try {
      const res = await adminFetch(`/api/project-categories/${encodeURIComponent(slug)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete category.');
      setFeedback(`Removed category "${slug}" (all products preserved).`);
      await loadCategories();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleAssignment(productSlug, categorySlug, subcategorySlug, action) {
    if (!categorySlug) {
      setError('Select a target project category first.');
      return;
    }
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const res = await adminFetch(
        `/api/project-categories/${encodeURIComponent(categorySlug)}/assign`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ productSlug, subcategorySlug, action }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update assignment.');
      if (liveMap) {
        const existing = liveMap.get(productSlug) || {};
        liveMap.set(productSlug, { ...existing, projectAssignments: data.projectAssignments });
      }
      setFeedback(
        action === 'remove'
          ? `Removed category assignment from ${productSlug}.`
          : `Assigned ${productSlug} to ${categorySlug}${subcategorySlug ? ` / ${subcategorySlug}` : ''}.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const activeCategoryObj = categories.find((c) => c.slug === assignCatSlug) || null;

  const searchableProducts = useMemo(() => {
    const mapBySlug = new Map();
    for (const p of baseProducts) mapBySlug.set(p.slug, p);
    if (liveMap) {
      for (const [slug, lp] of liveMap.entries()) {
        if (!mapBySlug.has(slug) && lp.publishStatus !== 'pending_review') {
          mapBySlug.set(slug, lp);
        }
      }
    }
    const all = Array.from(mapBySlug.values()).map((p) => mergeLiveProduct(p, liveMap, liveStatus));
    const q = productQuery.trim().toLowerCase();
    const filtered = q
      ? all.filter(
          (p) =>
            String(p.name || '').toLowerCase().includes(q) ||
            String(p.slug || '').toLowerCase().includes(q) ||
            String(p.externalCode || '').toLowerCase().includes(q)
        )
      : all;
    return filtered.slice(0, 25);
  }, [productQuery, liveMap, liveStatus]);

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
          {error}
        </div>
      )}

      {/* Create / Edit Project Category */}
      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <form
          onSubmit={handleSaveCategory}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-navy-900">
              Create / Edit Project Category
            </h2>
            <button
              type="button"
              onClick={applyDronePreset}
              className="rounded-lg border border-electric-200 bg-electric-50 px-3 py-1.5 text-xs font-semibold text-electric-700 hover:bg-electric-100"
            >
              Load Drone Projects Template
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-700">
              Category Name *
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => {
                  setCatName(e.target.value);
                  if (!catSlug) setCatSlug(toSlug(e.target.value));
                }}
                placeholder="e.g. Drone Projects"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Slug *
              <input
                type="text"
                required
                value={catSlug}
                onChange={(e) => setCatSlug(toSlug(e.target.value))}
                placeholder="drone-projects"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <label className="block text-xs font-semibold text-slate-700">
            Short Description
            <textarea
              rows={2}
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="What builders can create with parts in this category…"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-700">
              Category Image URL
              <input
                type="url"
                value={catImage}
                onChange={(e) => setCatImage(e.target.value)}
                placeholder="https://…"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Display Order
              <input
                type="number"
                value={catSortOrder}
                onChange={(e) => setCatSortOrder(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <label className="block text-xs font-semibold text-slate-700">
            Subcategories (one per line)
            <textarea
              rows={5}
              value={subLines}
              onChange={(e) => setSubLines(e.target.value)}
              placeholder="Drone frames&#10;Brushless motors&#10;Electronic speed controllers (ESCs)"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </label>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={catVisible}
              onChange={(e) => setCatVisible(e.target.checked)}
            />
            Visible to customers on Shop by Project
          </label>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl bg-electric-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-electric-700 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Save Project Category
          </button>
        </form>

        {/* Existing Categories List */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h3 className="font-display text-base font-bold text-navy-900">
            Existing Project Categories ({categories.length})
          </h3>
          {loading ? (
            <p className="mt-4 text-xs text-slate-500">Loading…</p>
          ) : categories.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
              <FolderKanban className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-2">No project categories yet. Create one on the left.</p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {categories.map((cat) => (
                <div
                  key={cat.slug}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-navy-900">{cat.name}</p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          cat.visible !== false
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {cat.visible !== false ? 'Visible' : 'Hidden'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      /{cat.slug} · {(cat.subcategories || []).length} subcategories
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => loadCategoryIntoForm(cat)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy-900 hover:border-electric-600"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleVisibility(cat)}
                      title={cat.visible !== false ? 'Hide category' : 'Show category'}
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-electric-600"
                    >
                      {cat.visible !== false ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat.slug)}
                      title="Delete category"
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-rose-600 hover:border-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Assign Existing Products to Project Categories (no product or stock duplication) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-bold text-navy-900">
              Assign Products to Project Categories
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              Assign existing products to one or more categories/subcategories without duplicating
              inventory or stock.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={assignCatSlug}
              onChange={(e) => {
                setAssignCatSlug(e.target.value);
                setAssignSubSlug('');
              }}
              aria-label="Target project category"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-navy-900"
            >
              <option value="">Select category…</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={assignSubSlug}
              onChange={(e) => setAssignSubSlug(e.target.value)}
              aria-label="Target subcategory"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-navy-900"
            >
              <option value="">General (no subcategory)</option>
              {(activeCategoryObj?.subcategories || []).map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={productQuery}
            onChange={(e) => setProductQuery(e.target.value)}
            placeholder="Search products by name, slug, or code (SEN…)…"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm focus:border-electric-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4 font-semibold">Product</th>
                <th className="py-2 pr-4 font-semibold">Live Stock</th>
                <th className="py-2 pr-4 font-semibold">Assigned Project Categories</th>
                <th className="py-2 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {searchableProducts.map((item) => {
                const badge = getStockBadgeInfo(item);
                const assignments = Array.isArray(item.projectAssignments)
                  ? item.projectAssignments
                  : [];
                return (
                  <tr key={item.slug}>
                    <td className="py-2.5 pr-4">
                      <p className="font-semibold text-navy-900">{item.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {item.formattedPrice || 'Price on enquiry'} · {item.externalCode || item.slug}
                      </p>
                    </td>
                    <td className="py-2.5 pr-4 whitespace-nowrap">
                      <span
                        className={`rounded-full px-2 py-0.5 font-semibold ${
                          badge.tone === 'in_stock'
                            ? 'bg-teal-50 text-teal-800'
                            : badge.tone === 'unavailable'
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4">
                      <div className="flex flex-wrap gap-1.5">
                        {assignments.length === 0 ? (
                          <span className="text-slate-400">None</span>
                        ) : (
                          assignments.map((a) => (
                            <span
                              key={`${a.categorySlug}:${a.subcategorySlug || ''}`}
                              className="inline-flex items-center gap-1 rounded-full bg-electric-50 px-2.5 py-0.5 text-[11px] font-medium text-electric-800"
                            >
                              {a.categorySlug}
                              {a.subcategorySlug ? ` / ${a.subcategorySlug}` : ''}
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  handleAssignment(
                                    item.slug,
                                    a.categorySlug,
                                    a.subcategorySlug || '',
                                    'remove'
                                  )
                                }
                                aria-label={`Remove ${a.categorySlug} from ${item.name}`}
                                className="ml-0.5 text-electric-600 hover:text-rose-700"
                              >
                                ×
                              </button>
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="py-2.5">
                      <button
                        type="button"
                        disabled={busy || !assignCatSlug}
                        onClick={() =>
                          handleAssignment(item.slug, assignCatSlug, assignSubSlug, 'assign')
                        }
                        className="rounded-lg bg-navy-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-navy-800 disabled:opacity-40"
                      >
                        Assign
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
