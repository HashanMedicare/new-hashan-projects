import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  RefreshCw,
  RotateCcw,
  Scale,
  Settings,
  SlidersHorizontal,
} from 'lucide-react';
import { adminFetch } from '../../lib/adminAuth';

export default function InventoryIntegrationPanel({ isLiveMongo }) {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [showLogs, setShowLogs] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [settingsForm, setSettingsForm] = useState({
    syncIntervalMinutes: 15,
    autoSyncEnabled: true,
    autoPublishComplete: true,
  });
  const [reviewEdits, setReviewEdits] = useState({});

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/inventory/status');
      const data = await res.json();
      setStatus(data);
      if (data.settings) {
        setSettingsForm({
          syncIntervalMinutes: data.settings.syncIntervalMinutes ?? 15,
          autoSyncEnabled: data.settings.autoSyncEnabled !== false,
          autoPublishComplete: data.settings.autoPublishComplete !== false,
        });
      }
      setError('');
    } catch {
      setError('Unable to reach /api/inventory/status from this host.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  async function runAction(actionKey, endpoint, body) {
    setBusyAction(actionKey);
    setFeedback('');
    setError('');
    try {
      const res = await adminFetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Action ${actionKey} failed.`);
      setFeedback(
        data.result?.message ||
          (actionKey === 'settings'
            ? 'Sync settings saved to MongoDB.'
            : actionKey === 'reconcile'
            ? `Reconcile complete: ${data.result?.discrepanciesResolved ?? 0} discrepancy(ies) resolved.`
            : actionKey === 'retry'
            ? `Retried ${data.result?.retried ?? 0} job(s): ${data.result?.succeeded ?? 0} succeeded.`
            : 'Inventory action completed.')
      );
      await loadStatus();
    } catch (err) {
      setError(err.message || 'Action failed.');
    } finally {
      setBusyAction('');
    }
  }

  async function handleApproveProduct(slug) {
    const edits = reviewEdits[slug] || {};
    await runAction(`approve-${slug}`, `/api/inventory/products/${encodeURIComponent(slug)}/approve`, {
      image: edits.image || '',
      description: edits.description || '',
    });
  }

  const connectionLabel = !isLiveMongo
    ? 'API Server Offline'
    : status?.configured
    ? 'Connected (Ready)'
    : 'Awaiting INVENTORY_ADMIN_EMAIL / Token';

  return (
    <div className="space-y-6">
      {/* Header + Action Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-lg font-bold text-navy-900">
                Central Inventory Integration
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  status?.configured && isLiveMongo
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-800'
                }`}
              >
                {status?.configured && isLiveMongo ? (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {connectionLabel}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              System:{' '}
              <span className="font-semibold text-navy-900">
                {status?.systemName || 'Hashan Projects Inventory (inventory.hashanprojects.in)'}
              </span>
              {status?.apiUrl ? (
                <span className="ml-2 text-xs text-slate-500">({status.apiUrl})</span>
              ) : null}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Single source of truth for SKU/code, stock quantity, selling price, and availability.
              Credentials stay server-side in <code className="rounded bg-slate-100 px-1">.env.local</code>.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={() => runAction('sync', '/api/inventory/sync')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-electric-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-electric-700 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busyAction === 'sync' ? 'animate-spin' : ''}`} />
              Sync Now
            </button>
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={() => runAction('retry', '/api/inventory/retry')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 transition hover:border-electric-600 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry Failed Syncs
            </button>
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={() => runAction('reconcile', '/api/inventory/reconcile')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 transition hover:border-electric-600 disabled:opacity-50"
            >
              <Scale className="h-3.5 w-3.5" />
              Reconcile Inventory
            </button>
            <button
              type="button"
              onClick={() => setShowLogs((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-electric-600"
            >
              <FileText className="h-3.5 w-3.5" />
              {showLogs ? 'Hide Sync Logs' : 'View Sync Logs'}
            </button>
            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-electric-600"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Configure Sync Settings
            </button>
          </div>
        </div>

        {feedback && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
            {feedback}
          </div>
        )}
        {error && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
            {error}
          </div>
        )}

        {/* Sync KPI Grid */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Total Synced Products
            </p>
            <p className="mt-1.5 font-display text-2xl font-bold text-navy-900">
              {loading ? '…' : status?.totalSynced ?? 0}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Last Successful Sync
            </p>
            <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-navy-900">
              <Clock className="h-3.5 w-3.5 text-teal-600" />
              {status?.lastSuccessfulSync
                ? new Date(status.lastSuccessfulSync).toLocaleString('en-IN')
                : 'Not synced yet'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Pending Syncs / Review
            </p>
            <p className="mt-1.5 font-display text-2xl font-bold text-amber-700">
              {(status?.pendingJobsCount ?? 0) + (status?.pendingReviewCount ?? 0)}
            </p>
            <p className="text-[11px] text-slate-500">
              {status?.pendingJobsCount ?? 0} jobs · {status?.pendingReviewCount ?? 0} review
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Failed Syncs
            </p>
            <p className="mt-1.5 font-display text-2xl font-bold text-rose-700">
              {status?.failedJobsCount ?? 0}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Stock Discrepancies
            </p>
            <p className="mt-1.5 font-display text-2xl font-bold text-navy-900">
              {status?.discrepanciesCount ?? 0}
            </p>
          </div>
        </div>
      </div>

      {/* Sync Settings Drawer */}
      {showSettings && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-electric-600" />
            <h3 className="font-display text-base font-bold text-navy-900">
              Synchronisation Settings
            </h3>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <label className="block text-xs font-semibold text-slate-700">
              Scheduled Interval (minutes)
              <input
                type="number"
                min={1}
                max={1440}
                value={settingsForm.syncIntervalMinutes}
                onChange={(e) =>
                  setSettingsForm((prev) => ({
                    ...prev,
                    syncIntervalMinutes: Number(e.target.value) || 15,
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-navy-900"
              />
            </label>
            <label className="flex items-center gap-2.5 self-end rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={settingsForm.autoSyncEnabled}
                onChange={(e) =>
                  setSettingsForm((prev) => ({ ...prev, autoSyncEnabled: e.target.checked }))
                }
              />
              Enable scheduled background sync
            </label>
            <label className="flex items-center gap-2.5 self-end rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={settingsForm.autoPublishComplete}
                onChange={(e) =>
                  setSettingsForm((prev) => ({ ...prev, autoPublishComplete: e.target.checked }))
                }
              />
              Auto-publish products with image &amp; description
            </label>
          </div>
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              disabled={busyAction === 'settings'}
              onClick={() => runAction('settings', '/api/inventory/settings', settingsForm)}
              className="rounded-xl bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
            >
              Save Sync Settings
            </button>
          </div>
        </div>
      )}

      {/* Pending Review Queue (new items missing images/description) */}
      {Array.isArray(status?.pendingProducts) && status.pendingProducts.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-white p-6 shadow-xs">
          <h3 className="font-display text-base font-bold text-navy-900">
            Pending Review Products ({status.pendingProducts.length})
          </h3>
          <p className="mt-1 text-xs text-slate-600">
            Imported from central inventory without product images or descriptions. Add details below
            before publishing to the storefront.
          </p>
          <div className="mt-4 space-y-3">
            {status.pendingProducts.map((item) => (
              <div
                key={item.slug}
                className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-navy-900">{item.name}</p>
                  <p className="text-xs text-slate-500">
                    Code: {item.externalCode || '—'} · Qty: {item.stockQty ?? 0} · Price:{' '}
                    {item.formattedPrice || '—'}
                  </p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <input
                      type="url"
                      placeholder="Product image URL"
                      value={reviewEdits[item.slug]?.image || ''}
                      onChange={(e) =>
                        setReviewEdits((prev) => ({
                          ...prev,
                          [item.slug]: { ...prev[item.slug], image: e.target.value },
                        }))
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Short product description"
                      value={reviewEdits[item.slug]?.description || ''}
                      onChange={(e) =>
                        setReviewEdits((prev) => ({
                          ...prev,
                          [item.slug]: { ...prev[item.slug], description: e.target.value },
                        }))
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => handleApproveProduct(item.slug)}
                  className="shrink-0 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                >
                  Approve &amp; Publish
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sync History Logs */}
      {showLogs && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h3 className="font-display text-base font-bold text-navy-900">Sync History &amp; Logs</h3>
          {Array.isArray(status?.logs) && status.logs.length > 0 ? (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-semibold">Timestamp</th>
                    <th className="py-2 pr-4 font-semibold">Trigger</th>
                    <th className="py-2 pr-4 font-semibold">Status</th>
                    <th className="py-2 pr-4 font-semibold">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {status.logs.map((log) => (
                    <tr key={log._id}>
                      <td className="py-2.5 pr-4 whitespace-nowrap text-slate-600">
                        {log.createdAt ? new Date(log.createdAt).toLocaleString('en-IN') : '—'}
                      </td>
                      <td className="py-2.5 pr-4 font-medium uppercase text-navy-900">
                        {log.type}
                      </td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold ${
                            log.status === 'success'
                              ? 'bg-emerald-50 text-emerald-700'
                              : log.status === 'partial'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {log.status}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 text-slate-700">{log.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-500">
              No sync events recorded yet. Configure <code className="rounded bg-slate-100 px-1">INVENTORY_API_URL</code>{' '}
              and credentials in <code className="rounded bg-slate-100 px-1">.env.local</code>, then click{' '}
              <strong>Sync Now</strong>.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
