import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, ExternalLink, Search } from 'lucide-react';
import { apiUrl } from '../../lib/apiBase';

const STATUSES = ['New', 'Contacted', 'Restocked', 'Closed'];

export default function ComponentRequestsPanel({ adminRole = 'Super Admin' }) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [query, setQuery] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set('status', statusFilter);
      if (query.trim()) qs.set('q', query.trim());
      if (fromDate) qs.set('from', fromDate);
      if (toDate) qs.set('to', toDate);

      const res = await fetch(apiUrl(`/api/component-requests?${qs.toString()}`), {
        headers: { 'x-admin-role': adminRole },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load requests.');
      setRequests(Array.isArray(data.requests) ? data.requests : []);
      setError('');
    } catch (err) {
      setError(err.message || 'Unable to load component requests.');
    } finally {
      setLoading(false);
    }
  }, [adminRole, statusFilter, query, fromDate, toDate]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  async function handleStatusChange(id, nextStatus) {
    setFeedback('');
    setError('');
    try {
      const res = await fetch(apiUrl(`/api/component-requests/${encodeURIComponent(id)}`), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-role': adminRole,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update status.');
      setFeedback(`Updated request status to "${nextStatus}".`);
      await loadRequests();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <BellRing className="h-5 w-5 text-electric-600" />
              <h2 className="font-display text-lg font-bold text-navy-900">
                Guest Component Requests ({requests.length})
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Customers do not receive automated messages when status changes unless a notification
              provider is separately configured. Setting status to <strong>Closed</strong> allows
              the customer to submit a new request later.
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search product, customer name, or contact…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-electric-600 focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-navy-900"
          >
            <option value="">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="From date"
              className="rounded-xl border border-slate-200 px-2 py-2 text-xs"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="To date"
              className="rounded-xl border border-slate-200 px-2 py-2 text-xs"
            />
          </div>
        </div>

        {feedback && (
          <p className="mt-3 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800">
            {feedback}
          </p>
        )}
        {error && (
          <p className="mt-3 rounded-xl bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-800">
            {error}
          </p>
        )}

        <div className="mt-4 overflow-x-auto">
          {loading ? (
            <p className="text-xs text-slate-500">Loading component requests…</p>
          ) : requests.length === 0 ? (
            <p className="text-xs text-slate-500">No matching guest component requests.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4 font-semibold">Date</th>
                  <th className="py-2 pr-4 font-semibold">Product</th>
                  <th className="py-2 pr-4 font-semibold">Live Stock</th>
                  <th className="py-2 pr-4 font-semibold">Customer &amp; Contact</th>
                  <th className="py-2 pr-4 font-semibold">Qty &amp; Message</th>
                  <th className="py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.map((r) => (
                  <tr key={r._id}>
                    <td className="py-2.5 pr-4 whitespace-nowrap text-slate-600">
                      {r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-IN') : '—'}
                    </td>
                    <td className="py-2.5 pr-4">
                      <Link
                        to={`/products/${r.productSlug}`}
                        className="inline-flex items-center gap-1 font-semibold text-navy-900 hover:text-electric-600"
                      >
                        {r.productName}
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                      {r.isSecondHand && (
                        <span className="ml-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                          {r.condition || 'Used'}
                        </span>
                      )}
                      {r.externalCode && (
                        <p className="text-[11px] text-slate-500">Code: {r.externalCode}</p>
                      )}
                    </td>
                    <td className="py-2.5 pr-4 whitespace-nowrap">
                      {typeof r.currentStock === 'number' ? (
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold ${
                            r.currentStock > 0
                              ? 'bg-teal-50 text-teal-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {r.currentStock} left
                        </span>
                      ) : (
                        <span className="text-amber-700">Stock unavailable</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-4">
                      <p className="font-semibold text-navy-900">{r.customerName}</p>
                      <p className="text-slate-600">{r.contact}</p>
                    </td>
                    <td className="py-2.5 pr-4">
                      <p className="font-semibold text-navy-900">Qty: {r.quantity}</p>
                      {r.message && <p className="max-w-xs text-slate-600">{r.message}</p>}
                    </td>
                    <td className="py-2.5">
                      <select
                        value={r.status}
                        onChange={(e) => handleStatusChange(r._id, e.target.value)}
                        aria-label={`Status for ${r.productName}`}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy-900"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
