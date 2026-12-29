import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, ShieldCheck, PackageSearch } from 'lucide-react';
import { apiUrl } from '../lib/apiBase';
import OrderInvoice from '../features/shop/OrderInvoice';

export default function OrdersPage() {
  const [searchParams] = useSearchParams();
  const [txnid, setTxnid] = useState(() => searchParams.get('txnid') || '');
  const [contact, setContact] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [activeOrder, setActiveOrder] = useState(null);
  const [history, setHistory] = useState([]);

  async function handleLookup(e) {
    e.preventDefault();
    const cleanTxn = txnid.trim();
    const cleanContact = contact.trim();
    if (!cleanTxn || !cleanContact) {
      setError('Please enter both your Transaction ID and your registered email or phone number.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const res = await fetch(apiUrl('/api/orders/lookup'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ txnid: cleanTxn, contact: cleanContact }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'No matching order found.');
      }
      setActiveOrder(data.order || null);
      setHistory(Array.isArray(data.history) ? data.history : []);
    } catch (err) {
      setActiveOrder(null);
      setHistory([]);
      setError(err.message || 'Unable to look up order.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-[75vh] bg-surface py-10 sm:py-14">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-electric-50 px-3 py-1 text-xs font-semibold text-electric-700">
            <PackageSearch className="h-3.5 w-3.5" aria-hidden="true" />
            Order History &amp; Tracking
          </span>
          <h1 className="mt-3 font-display text-2xl font-bold text-navy-900 sm:text-3xl">
            Track your order &amp; download invoice
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            Enter your PayU Transaction ID along with the email address or phone number used at
            checkout to verify ownership, view order status, and download your PDF invoice.
          </p>

          <form onSubmit={handleLookup} className="mt-6 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <div>
              <label htmlFor="order-txnid" className="sr-only">
                Transaction ID
              </label>
              <input
                id="order-txnid"
                type="text"
                required
                value={txnid}
                onChange={(e) => setTxnid(e.target.value)}
                placeholder="Transaction ID (e.g. HP179855...)"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-navy-900 focus:border-electric-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="order-contact" className="sr-only">
                Registered Email or Phone
              </label>
              <input
                id="order-contact"
                type="text"
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="Registered email or phone number"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-navy-900 focus:border-electric-600 focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-electric-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-electric-700 disabled:opacity-50"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              {busy ? 'Checking…' : 'Find Order'}
            </button>
          </form>

          <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-teal-600" aria-hidden="true" />
            Protected by customer verification and rate limiting. Orders belonging to other
            customers are never exposed.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
            >
              {error}
            </div>
          )}
        </div>

        {activeOrder && (
          <div className="mt-8 space-y-6">
            <OrderInvoice order={activeOrder} />

            {history.length > 1 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
                <h2 className="font-display text-lg font-bold text-navy-900">
                  Your Previous Confirmed Orders ({history.length})
                </h2>
                <div className="mt-4 divide-y divide-slate-200">
                  {history.map((item) => {
                    const isSelected = item.txnid === activeOrder.txnid;
                    return (
                      <div
                        key={item.txnid}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                      >
                        <div>
                          <p className="font-semibold text-navy-900">
                            {item.invoiceNumber} · <code className="font-mono text-xs">{item.txnid}</code>
                          </p>
                          <p className="text-xs text-slate-500">
                            {new Date(item.paidAt || item.createdAt).toLocaleDateString('en-IN')} ·{' '}
                            {item.items?.length || 0} item(s) ·{' '}
                            <span className="capitalize">{item.fulfillmentStatus || 'processing'}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-navy-900">
                            ₹{Number(item.totalAmount || 0).toLocaleString('en-IN')}
                          </span>
                          <button
                            type="button"
                            onClick={() => setActiveOrder(item)}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                              isSelected
                                ? 'bg-navy-900 text-white'
                                : 'border border-slate-300 text-navy-900 hover:bg-slate-50'
                            }`}
                          >
                            {isSelected ? 'Viewing' : 'View Invoice'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
