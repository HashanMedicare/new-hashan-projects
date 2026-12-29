import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Mail,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { products } from '../data/products';
import { siteInfo } from '../data/siteInfo';
import { apiUrl } from '../lib/apiBase';

export default function BulkEnquiryPage() {
  const [customerName, setCustomerName] = useState('');
  const [company, setCompany] = useState('');
  const [contact, setContact] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [bomText, setBomText] = useState('');
  const [selectedSlug, setSelectedSlug] = useState(products[0]?.slug || '');
  const [items, setItems] = useState([]);

  const [submitting, setSubmitting] = useState(false);
  const [apiResult, setApiResult] = useState(null);
  const [apiError, setApiError] = useState('');

  const addItem = () => {
    const prod = products.find((p) => p.slug === selectedSlug);
    if (!prod) return;
    setItems((prev) => {
      const existing = prev.find((i) => i.slug === prod.slug);
      if (existing) {
        return prev.map((i) => (i.slug === prod.slug ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { slug: prod.slug, name: prod.name, price: prod.price, quantity: 10 }];
    });
  };

  const updateQty = (slug, qty) => {
    const n = Math.max(1, Math.min(10000, Number(qty) || 1));
    setItems((prev) => prev.map((i) => (i.slug === slug ? { ...i, quantity: n } : i)));
  };

  const removeItem = (slug) => {
    setItems((prev) => prev.filter((i) => i.slug !== slug));
  };

  const handleBomUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 200 * 1024) {
      setApiError('BOM file must be under 200 KB.');
      return;
    }
    const text = await file.text();
    setBomText(text.slice(0, 6000));
    setApiError('');
  };

  const estimatedTotal = useMemo(
    () => items.reduce((sum, i) => sum + (typeof i.price === 'number' ? i.price * i.quantity : 0), 0),
    [items]
  );

  const emailDraftHref = useMemo(() => {
    const lines = [
      'Hello Hashan Projects team,',
      '',
      'Bulk / Institutional Quotation Request:',
      `Name: ${customerName || '(Not provided)'}`,
      company ? `Organization / College: ${company}` : null,
      `Contact (Email/Phone): ${contact || '(Not provided)'}`,
      `Delivery Location: ${location || '(Not provided)'}`,
      '',
      items.length ? 'Requested Products:' : null,
      ...items.map((i) => `- ${i.name} x ${i.quantity}`),
      bomText.trim() ? `\nBOM / Component List:\n${bomText.trim()}` : null,
      notes.trim() ? `\nAdditional Notes:\n${notes.trim()}` : null,
      '',
      `Estimated Catalog Reference Sum: ₹${estimatedTotal.toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
    ].filter((l) => l !== null);

    return `mailto:${siteInfo.email}?subject=${encodeURIComponent(
      `Bulk Quotation Request${company ? ` - ${company}` : ''}`
    )}&body=${encodeURIComponent(lines.join('\r\n'))}`;
  }, [customerName, company, contact, location, items, bomText, notes, estimatedTotal]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    setApiResult(null);
    if (!customerName.trim() || !contact.trim() || !location.trim()) {
      setApiError('Please fill in your name, contact email/phone, and delivery location.');
      return;
    }
    if (items.length === 0 && !bomText.trim()) {
      setApiError('Add at least one component or paste/upload a BOM list.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(apiUrl('/api/bulk-enquiries'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          company: company.trim(),
          contact: contact.trim(),
          location: location.trim(),
          items: items.map((i) => ({ slug: i.slug, quantity: i.quantity })),
          bomText: bomText.trim(),
          notes: notes.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setApiError(
          data.error ||
            'Online bulk submission is not connected yet. Use "Open Email Draft" below to send your quotation request.'
        );
        return;
      }
      setApiResult(data);
    } catch {
      setApiError(
        'Online bulk submission is unavailable right now. Use "Open Email Draft" below to send your request.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-surface py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-electric-700">
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
            Bulk &amp; Institutional Orders
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold text-navy-900 sm:text-4xl">
            Bulk Enquiry &amp; Quotation Request
          </h1>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Request custom pricing for college labs, workshops, or bulk component orders. Add
            products below or upload your BOM list.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 grid gap-8 lg:grid-cols-12">
          <div className="min-w-0 space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
            <h2 className="font-display text-lg font-bold text-navy-900">1. Contact &amp; Delivery</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium text-navy-900">
                Full Name *
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-sm font-medium text-navy-900">
                Company / College (optional)
                <input
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-sm font-medium text-navy-900">
                Email or Phone *
                <input
                  required
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-sm font-medium text-navy-900">
                Delivery City / Pincode *
                <input
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                />
              </label>
            </div>

            <div className="border-t border-slate-200 pt-5">
              <h2 className="font-display text-lg font-bold text-navy-900">
                2. Add Components from Catalog
              </h2>
              <div className="mt-3 flex flex-wrap gap-2">
                <select
                  value={selectedSlug}
                  onChange={(e) => setSelectedSlug(e.target.value)}
                  aria-label="Select catalog product"
                  className="w-full min-w-0 max-w-full flex-1 rounded-xl border border-slate-200 bg-surface px-3 py-2.5 text-sm"
                >
                  {products.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {p.name} ({p.formattedPrice})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={addItem}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add
                </button>
              </div>

              {items.length > 0 && (
                <ul className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-surface px-4">
                  {items.map((item) => (
                    <li
                      key={item.slug}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                    >
                      <span className="font-medium text-navy-900">{item.name}</span>
                      <div className="flex items-center gap-2">
                        <label className="text-xs text-slate-600">
                          Qty
                          <input
                            type="number"
                            min="1"
                            max="10000"
                            value={item.quantity}
                            onChange={(e) => updateQty(item.slug, e.target.value)}
                            aria-label={`Quantity for ${item.name}`}
                            className="ml-1.5 w-20 rounded-lg border border-slate-200 bg-white px-2 py-1 text-sm"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => removeItem(item.slug)}
                          aria-label={`Remove ${item.name}`}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="border-t border-slate-200 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="bom-textarea" className="text-sm font-semibold text-navy-900">
                  3. Paste or Upload BOM (CSV / TXT)
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-navy-900 hover:border-electric-600">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Upload BOM File
                  <input
                    type="file"
                    accept=".csv,.txt"
                    onChange={handleBomUpload}
                    className="sr-only"
                  />
                </label>
              </div>
              <textarea
                id="bom-textarea"
                rows={4}
                value={bomText}
                onChange={(e) => setBomText(e.target.value)}
                placeholder="Example:&#10;ESP32, 25&#10;DHT11 Sensor, 25&#10;Jumper Wires Male-to-Female, 50"
                className="mt-2 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
              />
              <label className="mt-3 block text-sm font-medium text-navy-900">
                Additional Notes (optional)
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                />
              </label>
            </div>
          </div>

          <div className="min-w-0 space-y-5 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="font-display text-lg font-bold text-navy-900">Quotation Summary</h2>
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-600">Selected Catalog Items</dt>
                  <dd className="font-semibold text-navy-900">{items.length}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Reference Catalog Sum</dt>
                  <dd className="font-display text-base font-bold tabular-nums text-navy-900">
                    ₹
                    {estimatedTotal.toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </dd>
                </div>
              </dl>
              <p className="mt-3 text-xs text-slate-500">
                Snapshot ({siteInfo.catalogSnapshotDate}). Bulk discounts, GST, and shipping are
                confirmed in your formal quotation.
              </p>

              {apiError && (
                <div
                  className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
                  role="alert"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{apiError}</span>
                </div>
              )}

              {apiResult && (
                <div
                  className="mt-4 flex items-start gap-2 rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs text-teal-900"
                  role="status"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Saved bulk enquiry #{apiResult.id}. Our team will send a formal quotation to{' '}
                    {contact}.
                  </span>
                </div>
              )}

              <div className="mt-5 space-y-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-navy-900 py-3 text-sm font-semibold text-white transition hover:bg-navy-800 disabled:opacity-60"
                >
                  {submitting ? 'Submitting…' : 'Submit Bulk Enquiry'}
                </button>
                <a
                  href={emailDraftHref}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-electric-600 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-electric-700"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  Open Email Draft
                </a>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
