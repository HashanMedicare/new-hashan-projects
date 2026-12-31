import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Recycle, Tag, Trash2 } from 'lucide-react';
import { apiUrl } from '../../lib/apiBase';
import { adminFetch } from '../../lib/adminAuth';
import { categories as baseCategories, products as baseProducts } from '../../data/products';

const CONDITIONS = ['Used – Like New', 'Used – Good', 'Used – Fair'];

function toLocalDateTimeInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function SecondHandAndSalePanel({ isLiveMongo }) {
  const [usedItems, setUsedItems] = useState([]);
  const [sale, setSale] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Second-Hand Form
  const [usedSlug, setUsedSlug] = useState('');
  const [usedName, setUsedName] = useState('');
  const [usedCategory, setUsedCategory] = useState(baseCategories[0]?.slug || 'sensors');
  const [usedCondition, setUsedCondition] = useState(CONDITIONS[0]);
  const [usedNotes, setUsedNotes] = useState('');
  const [usedTesting, setUsedTesting] = useState('');
  const [usedWarranty, setUsedWarranty] = useState('');
  const [usedPrice, setUsedPrice] = useState('');
  const [usedQty, setUsedQty] = useState('1');
  const [usedPhotos, setUsedPhotos] = useState('');
  const [usedDesc, setUsedDesc] = useState('');
  const [usedLinkedSlug, setUsedLinkedSlug] = useState('');

  // Year-End Sale Form
  const [saleTitle, setSaleTitle] = useState('Year-End Sale');
  const [saleEnabled, setSaleEnabled] = useState(false);
  const [saleStart, setSaleStart] = useState('');
  const [saleEnd, setSaleEnd] = useState('');
  const [saleDiscountType, setSaleDiscountType] = useState('percentage');
  const [saleDiscountVal, setSaleDiscountVal] = useState('15');
  const [saleItems, setSaleItems] = useState([]);
  const [saleSearch, setSaleSearch] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [uRes, sRes] = await Promise.all([
        fetch(apiUrl('/api/second-hand')),
        fetch(apiUrl('/api/sales/year-end')),
      ]);
      if (uRes.ok) {
        const ud = await uRes.json();
        setUsedItems(Array.isArray(ud.products) ? ud.products : []);
      }
      if (sRes.ok) {
        const sd = await sRes.json();
        if (sd.sale) {
          setSale(sd.sale);
          setSaleTitle(sd.sale.title || 'Year-End Sale');
          setSaleEnabled(sd.sale.enabled !== false);
          setSaleStart(toLocalDateTimeInput(sd.sale.startsAt));
          setSaleEnd(toLocalDateTimeInput(sd.sale.endsAt));
          setSaleDiscountType(sd.sale.discountType || 'percentage');
          setSaleDiscountVal(String(sd.sale.discountValue ?? 15));
          setSaleItems(Array.isArray(sd.sale.items) ? sd.sale.items : []);
        }
      }
    } catch {
      // Ignore initial load error in static preview
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSaveUsed(e) {
    e.preventDefault();
    if (!isLiveMongo) {
      setError('MongoDB API is offline on this host.');
      return;
    }
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const res = await adminFetch('/api/second-hand', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: usedSlug.trim() || undefined,
          name: usedName.trim(),
          condition: usedCondition,
          conditionNotes: usedNotes.trim(),
          testingStatus: usedTesting.trim(),
          warrantyTerms: usedWarranty.trim(),
          price: Number(usedPrice),
          stockQty: Number.parseInt(usedQty, 10),
          categories: [usedCategory],
          images: usedPhotos
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
          description: usedDesc.trim(),
          linkedProductSlug: usedLinkedSlug.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save second-hand listing.');
      setFeedback(`Saved second-hand listing "${data.product.name}" (Stock: ${data.product.stockQty}).`);
      setUsedSlug('');
      setUsedName('');
      setUsedNotes('');
      setUsedTesting('');
      setUsedWarranty('');
      setUsedPrice('');
      setUsedQty('1');
      setUsedPhotos('');
      setUsedDesc('');
      setUsedLinkedSlug('');
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteUsed(slug) {
    setBusy(true);
    setError('');
    try {
      await adminFetch(`/api/second-hand/${encodeURIComponent(slug)}`, { method: 'DELETE' });
      setFeedback(`Deleted second-hand listing "${slug}".`);
      await loadData();
    } catch {
      setError('Failed to delete listing.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveSale(e, forceDisable = false) {
    if (e) e.preventDefault();
    if (!isLiveMongo) {
      setError('MongoDB API is offline on this host.');
      return;
    }
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const res = await adminFetch('/api/sales/year-end', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: saleTitle.trim() || 'Year-End Sale',
          enabled: forceDisable ? false : saleEnabled,
          startsAt: new Date(saleStart).toISOString(),
          endsAt: new Date(saleEnd).toISOString(),
          discountType: saleDiscountType,
          discountValue: Number(saleDiscountVal) || 0,
          items: saleItems,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save Year-End Sale.');
      setSale(data.sale);
      if (forceDisable) setSaleEnabled(false);
      setFeedback(`Saved Year-End Sale (Status: ${data.sale.status}).`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const allSelectableProducts = useMemo(() => {
    const q = saleSearch.trim().toLowerCase();
    const combined = [...usedItems, ...baseProducts];
    const filtered = q
      ? combined.filter((p) => String(p.name || '').toLowerCase().includes(q))
      : combined;
    return filtered.slice(0, 20);
  }, [usedItems, saleSearch]);

  function toggleSaleProduct(product) {
    const exists = saleItems.some((i) => i.slug === product.slug);
    if (exists) {
      setSaleItems((prev) => prev.filter((i) => i.slug !== product.slug));
    } else {
      setSaleItems((prev) => [
        ...prev,
        {
          slug: product.slug,
          discountType: saleDiscountType,
          discountValue: Number(saleDiscountVal) || 0,
        },
      ]);
    }
  }

  function previewSalePrice(regularPrice) {
    if (typeof regularPrice !== 'number') return null;
    const val = Number(saleDiscountVal) || 0;
    if (saleDiscountType === 'fixed_price') return Math.max(0, Math.min(regularPrice, val));
    return Math.round(regularPrice * (1 - val / 100) * 100) / 100;
  }

  return (
    <div className="space-y-8">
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

      {/* Second-Hand Components Manager */}
      <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        <form
          onSubmit={handleSaveUsed}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="flex items-center gap-2">
            <Recycle className="h-5 w-5 text-amber-600" />
            <h2 className="font-display text-lg font-bold text-navy-900">
              Create / Edit Second-Hand Listing
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-700">
              Product Name *
              <input
                type="text"
                required
                value={usedName}
                onChange={(e) => setUsedName(e.target.value)}
                placeholder="e.g. Arduino Uno R3 (Pre-owned)"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Condition *
              <select
                value={usedCondition}
                onChange={(e) => setUsedCondition(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-xs font-semibold text-slate-700">
              Selling Price (INR) *
              <input
                type="number"
                required
                min={0}
                value={usedPrice}
                onChange={(e) => setUsedPrice(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Separate Stock Qty *
              <input
                type="number"
                required
                min={0}
                value={usedQty}
                onChange={(e) => setUsedQty(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Category
              <select
                value={usedCategory}
                onChange={(e) => setUsedCategory(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {baseCategories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-700">
              Testing Status
              <input
                type="text"
                value={usedTesting}
                onChange={(e) => setUsedTesting(e.target.value)}
                placeholder="e.g. Bench tested OK"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Warranty / Return Terms
              <input
                type="text"
                value={usedWarranty}
                onChange={(e) => setUsedWarranty(e.target.value)}
                placeholder="e.g. 7-day testing replacement"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <label className="block text-xs font-semibold text-slate-700">
            Condition Notes (scratches, missing accessories, defects)
            <input
              type="text"
              value={usedNotes}
              onChange={(e) => setUsedNotes(e.target.value)}
              placeholder="Minor pin scuffing; no USB cable included"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </label>

          <label className="block text-xs font-semibold text-slate-700">
            Photos (one image URL per line)
            <textarea
              rows={2}
              value={usedPhotos}
              onChange={(e) => setUsedPhotos(e.target.value)}
              placeholder="https://…"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-700">
              Description
              <input
                type="text"
                value={usedDesc}
                onChange={(e) => setUsedDesc(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Linked New Product Slug (optional)
              <input
                type="text"
                value={usedLinkedSlug}
                onChange={(e) => setUsedLinkedSlug(e.target.value)}
                placeholder="e.g. arduino-uno-r3"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Save Second-Hand Listing
          </button>
        </form>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h3 className="font-display text-base font-bold text-navy-900">
            Second-Hand Listings ({usedItems.length})
          </h3>
          <div className="mt-4 space-y-3">
            {usedItems.length === 0 ? (
              <p className="text-xs text-slate-500">No second-hand listings yet.</p>
            ) : (
              usedItems.map((item) => (
                <div
                  key={item.slug}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                >
                  <div>
                    <p className="text-sm font-bold text-navy-900">{item.name}</p>
                    <p className="text-xs text-slate-600">
                      {item.condition} · ₹{item.price} · <strong>{item.stockQty} left</strong>
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setUsedSlug(item.slug);
                        setUsedName(item.name);
                        setUsedCondition(item.condition);
                        setUsedNotes(item.conditionNotes || '');
                        setUsedTesting(item.testingStatus || '');
                        setUsedWarranty(item.warrantyTerms || '');
                        setUsedPrice(String(item.price));
                        setUsedQty(String(item.stockQty));
                        setUsedPhotos((item.images || []).join('\n'));
                        setUsedDesc(item.description || '');
                        setUsedLinkedSlug(item.linkedProductSlug || '');
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteUsed(item.slug)}
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Configurable Year-End Sale */}
      <form
        onSubmit={(e) => handleSaveSale(e, false)}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Tag className="h-5 w-5 text-rose-600" />
            <h2 className="font-display text-lg font-bold text-navy-900">
              Year-End Sale Configuration
            </h2>
            {sale && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                  sale.status === 'active'
                    ? 'bg-emerald-100 text-emerald-800'
                    : sale.status === 'scheduled'
                    ? 'bg-blue-100 text-blue-800'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {sale.status}
              </span>
            )}
          </div>
          {sale?.status === 'active' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleSaveSale(null, true)}
              className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              End Sale Now
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <label className="text-xs font-semibold text-slate-700">
            Sale Title
            <input
              type="text"
              value={saleTitle}
              onChange={(e) => setSaleTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </label>
          <label className="text-xs font-semibold text-slate-700">
            Start (Local Time) *
            <input
              type="datetime-local"
              required
              value={saleStart}
              onChange={(e) => setSaleStart(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </label>
          <label className="text-xs font-semibold text-slate-700">
            End (Local Time) *
            <input
              type="datetime-local"
              required
              value={saleEnd}
              onChange={(e) => setSaleEnd(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs font-semibold text-slate-700">
              Discount Type
              <select
                value={saleDiscountType}
                onChange={(e) => setSaleDiscountType(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs"
              >
                <option value="percentage">% Off</option>
                <option value="fixed_price">Fixed ₹</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Value
              <input
                type="number"
                min={0}
                value={saleDiscountVal}
                onChange={(e) => setSaleDiscountVal(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-2 py-2 text-xs"
              />
            </label>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={saleEnabled}
            onChange={(e) => setSaleEnabled(e.target.checked)}
          />
          Enable sale during the configured dates ({saleItems.length} participating product(s))
        </label>

        <div>
          <input
            type="search"
            value={saleSearch}
            onChange={(e) => setSaleSearch(e.target.value)}
            placeholder="Search products (new or second-hand) to include in Year-End Sale…"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm"
          />
          <div className="mt-3 max-h-60 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
            {allSelectableProducts.map((p) => {
              const checked = saleItems.some((i) => i.slug === p.slug);
              const preview = previewSalePrice(p.price);
              return (
                <label
                  key={p.slug}
                  className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs hover:bg-slate-50"
                >
                  <span className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSaleProduct(p)}
                    />
                    <span className="font-semibold text-navy-900">{p.name}</span>
                    {p.isSecondHand && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                        {p.condition}
                      </span>
                    )}
                  </span>
                  <span className="tabular-nums text-slate-600">
                    Regular: ₹{p.price} →{' '}
                    <strong className="text-rose-700">
                      Preview: ₹{preview ?? '—'}
                    </strong>
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
        >
          Save Year-End Sale
        </button>
      </form>
    </div>
  );
}
