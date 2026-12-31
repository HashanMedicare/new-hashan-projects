import { useState, useRef, useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Heart,
  Scale,
  ShoppingCart,
  ChevronDown,
  LayoutGrid,
  Trash2,
  Minus,
  Plus,
} from 'lucide-react';
import { useShop, ProductActions } from './Shop';
import { catalogue, quote, maxQuantity } from './store';
import { categories, products } from '../../data/products';
import { siteInfo } from '../../data/siteInfo';
import ProductCard from '../../components/products/ProductCard';
import { money } from './store';
import { apiUrl } from '../../lib/apiBase';
import { computeShippingFee, SHIPPING_CONFIG, STORE_PICKUP_INFO } from '../../config/shipping';
import OrderStatusBanner from './OrderStatusBanner';
import OrderInvoice from './OrderInvoice';
import {
  fetchLiveProductMap,
  getLiveCategoryList,
  getMergedCatalogList,
  getStockBadgeInfo,
  mergeLiveProduct,
  useLiveCatalogState,
} from '../../services/liveCatalog';

export function StoreLinks() {
  const { wishlist, comparison, cart } = useShop();
  return (
    <div className="store-links">
      {[
        [Heart, 'Wishlist', '/wishlist', wishlist.length],
        [Scale, 'Compare', '/compare', comparison.length],
        [ShoppingCart, 'Enquiry cart', '/cart', Object.values(cart).reduce((a, b) => a + b, 0)],
      ].map(([Icon, label, path, count]) => (
        <NavLink key={path} to={path}>
          <Icon size={18} />
          <span className="max-[1151px]:sr-only">{label}</span> <b>{count}</b>
        </NavLink>
      ))}
    </div>
  );
}

export function StoreBar() {
  const { temporary } = useShop();
  const menu = useRef();
  const location = useLocation();
  const { liveMap, liveStatus } = useLiveCatalogState();
  const mergedList = getMergedCatalogList(products, liveMap, liveStatus);
  const liveCategories = getLiveCategoryList(categories, mergedList);
  useEffect(() => {
    menu.current.open = false;
  }, [location]);
  useEffect(() => {
    function close(e) {
      if (!menu.current.contains(e.target)) menu.current.open = false;
    }
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);
  return (
    <>
      <nav aria-label="Primary" className="bg-navy-900 text-white">
        <div className="store-tools">
          <details
            ref={menu}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) menu.current.open = false;
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                menu.current.open = false;
                menu.current.querySelector('summary').focus();
              }
            }}
          >
            <summary>
              <LayoutGrid size={17} /> Categories <ChevronDown size={14} />
            </summary>
            <div className="store-menu">
              <Link to="/products">
                All components <span>{mergedList.length}</span>
              </Link>
              {liveCategories.map((c) => (
                <Link key={c.slug} to={'/products?category=' + c.slug}>
                  {c.name}
                  <span>{c.count}</span>
                </Link>
              ))}
            </div>
          </details>
          <div className="store-navigation">
            {Object.entries({
              '/': 'Home',
              '/products': 'Components',
              '/shop-by-project': 'Shop by Project',
              '/second-hand': 'Second-Hand',
              '/projects': 'Ready-made projects',
              '/projects/custom': 'Project builder',
              '/services': 'Services',
              '/about': 'About',
            }).map(([path, label]) => (
              <NavLink key={path} end to={path}>
                {label}
              </NavLink>
            ))}
          </div>
          <div className="flex-1" />
          <div className="flex lg:hidden">
            <StoreLinks />
          </div>
          <Link className="store-contact" to="/contact">
            Contact us →
          </Link>
        </div>
      </nav>
      {temporary && (
        <p role="status" className="bg-amber-50 p-2 text-center text-sm">
          Browser storage unavailable. Selections will last until you reload.
        </p>
      )}
    </>
  );
}

function Frame({ title, children, empty }) {
  return (
    <div className="bg-surface py-10 text-navy-900 min-h-[55vh]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          <Link className="project-link" to="/products">
            Browse components →
          </Link>
        </div>
        {empty ? (
          <div className="project-panel py-16 text-center">
            <h2 className="font-semibold">{empty}</h2>
            <Link className="project-btn mt-6" to="/products">
              Find components
            </Link>
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

export function Wishlist() {
  const { wishlist } = useShop();
  const { liveMap, liveStatus } = useLiveCatalogState();
  const items = wishlist
    .map((s) => mergeLiveProduct(catalogue.get(s) || liveMap?.get(s), liveMap, liveStatus))
    .filter(Boolean);
  return (
    <Frame title="Wishlist" empty={!items.length && 'Save parts with the heart on any component.'}>
      <p className="mb-5">
        Saved in this browser. Add parts to your enquiry or compare them side by side.
      </p>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((p) => (
          <ProductCard key={p.slug} product={p} />
        ))}
      </div>
    </Frame>
  );
}

export function Compare() {
  const { comparison, toggleCompare } = useShop();
  const { liveMap, liveStatus } = useLiveCatalogState();
  const items = comparison
    .map((s) => mergeLiveProduct(catalogue.get(s) || liveMap?.get(s), liveMap, liveStatus))
    .filter(Boolean);
  const rows = [
    ['Listed price', (p) => p.formattedPrice],
    ['Availability', (p) => (p.isInStock ? 'In stock' : 'Out of stock')],
    [
      'Category',
      (p) =>
        categories
          .filter((c) => (p.categories || []).includes(c.slug))
          .map((c) => c.name)
          .join(', ') || 'Unassigned',
    ],
    [
      'Specifications',
      (p) => p.specs?.map((x) => x.label + ' ' + x.value).join(', ') || 'Ask for specifications',
    ],
  ];
  return (
    <Frame title="Compare components">
      <p className="mb-4">
        Choose up to three parts. Prices and stock reflect {siteInfo.catalogSnapshotDate}.
      </p>
      {items.length < 3 && (
        <label className="mb-6 block font-medium">
          Add to comparison
          <select
            className="mt-2 block max-w-full rounded-xl border border-slate-300 bg-white p-3"
            value=""
            onChange={(e) => toggleCompare(e.target.value)}
          >
            <option disabled value="">
              Choose a component
            </option>
            {products
              .filter((p) => !items.includes(p))
              .map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.name}
                </option>
              ))}
          </select>
        </label>
      )}
      {items.length > 0 && (
        <div
          tabIndex={0}
          role="region"
          aria-label="Comparison table"
          className="overflow-auto rounded-2xl border border-slate-200 bg-white"
        >
          <table className="compare-grid">
            <thead>
              <tr>
                <th>Component</th>
                {items.map((p) => (
                  <th key={p.slug} scope="col">
                    <Link to={'/products/' + p.slug}>
                      <img className="mx-auto mb-3 h-28 object-contain" src={p.image} alt="" />
                      {p.name}
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([name, get]) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  {items.map((p) => (
                    <td key={p.slug}>{get(p)}</td>
                  ))}
                </tr>
              ))}
              <tr>
                <th scope="row">Enquiry</th>
                {items.map((p) => (
                  <td key={p.slug}>
                    <ProductActions product={p} />
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </Frame>
  );
}

function Quantity({ product, quantity }) {
  const { setQuantity } = useShop();
  const [value, setValue] = useState(String(quantity));
  const change = (n) => setQuantity(product.slug, n);
  return (
    <div className="stepper">
      <button
        disabled={quantity === 1}
        aria-label={'Decrease ' + product.name}
        onClick={() => change(quantity - 1)}
      >
        <Minus size={15} />
      </button>
      <input
        aria-label={'Quantity for ' + product.name}
        type="number"
        min="1"
        max={maxQuantity}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        onBlur={() => {
          const n = Math.min(maxQuantity, Math.max(1, Math.round(+value || quantity)));
          setValue(String(n));
          change(n);
        }}
      />
      <button
        disabled={quantity === maxQuantity}
        aria-label={'Increase ' + product.name}
        onClick={() => change(quantity + 1)}
      >
        <Plus size={15} />
      </button>
    </div>
  );
}

export function Cart() {
  const { cart, setQuantity } = useShop();
  const location = useLocation();
  const [notes, setNotes] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState('shipping');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Tamil Nadu');
  const [pincode, setPincode] = useState('');
  const [payuStatus, setPayuStatus] = useState({ configured: false, mode: 'test', loaded: false });
  const [orderBusy, setOrderBusy] = useState(false);
  const [orderResult, setOrderResult] = useState(null);
  const [verifiedReceipt, setVerifiedReceipt] = useState(null);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptError, setReceiptError] = useState('');
  const [orderError, setOrderError] = useState('');
  const [dismissedFailedBanner, setDismissedFailedBanner] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() => `hp-ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const { liveMap: initialLiveMap, liveStatus } = useLiveCatalogState();
  const [liveMapOverride, setLiveMapOverride] = useState(null);
  const liveMap = liveMapOverride || initialLiveMap;
  const { lines: rawLines } = quote(cart, '');
  const lines = rawLines.map((l) => ({
    ...l,
    product: mergeLiveProduct(l.product, liveMap, liveStatus),
  }));
  const inStockLines = lines.filter(
    (l) => l.product.isInStock && (typeof l.product.stockQty !== 'number' || l.product.stockQty >= l.quantity)
  );
  const outOfStockLines = lines.filter((l) => !inStockLines.includes(l));
  const billableUnits = inStockLines.reduce((sum, l) => sum + l.quantity, 0);
  const billableSubtotal = inStockLines.reduce(
    (sum, l) => sum + (Number(l.product.effectivePrice ?? l.product.price) || 0) * l.quantity,
    0
  );
  const shippingFee = computeShippingFee({
    deliveryMethod,
    subtotalINR: billableSubtotal,
  });
  const billableTotal = billableSubtotal + shippingFee;
  const allowPayuOnline =
    payuStatus.configured &&
    (payuStatus.mode === 'live' ||
      import.meta.env.VITE_ALLOW_PAYU_TEST === 'true' ||
      (typeof window !== 'undefined' &&
        (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')));

  const paymentParams = new URLSearchParams(location.search);
  const paymentOutcome = paymentParams.get('payment');
  const paymentTxnId = paymentParams.get('txnid');
  const paymentReceiptToken = paymentParams.get('rt');

  useEffect(() => {
    fetch(apiUrl('/api/payments/payu/status'))
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.configured === 'boolean') {
          setPayuStatus({ ...data, loaded: true });
        } else {
          setPayuStatus((prev) => ({ ...prev, loaded: true }));
        }
      })
      .catch(() => {
        setPayuStatus((prev) => ({ ...prev, loaded: true }));
      });
  }, []);

  useEffect(() => {
    if (paymentOutcome === 'success') {
      if (lines.length > 0) {
        for (const l of lines) setQuantity(l.product.slug, 0);
      }
      fetchLiveProductMap({ force: true })
        .then((res) => setLiveMapOverride(res.map))
        .catch(() => {});

      if (paymentTxnId && paymentReceiptToken) {
        setReceiptLoading(true);
        setReceiptError('');
        fetch(
          apiUrl(
            `/api/orders/receipt?txnid=${encodeURIComponent(paymentTxnId)}&rt=${encodeURIComponent(
              paymentReceiptToken
            )}`
          )
        )
          .then(async (res) => {
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || 'Could not load verified receipt.');
            setVerifiedReceipt(data.order || null);
          })
          .catch((err) => {
            setVerifiedReceipt(null);
            setReceiptError(err.message || 'Could not load verified receipt.');
          })
          .finally(() => setReceiptLoading(false));
      }
    }
    if (paymentOutcome === 'failed') {
      setDismissedFailedBanner(false);
      setOrderError('PayU payment was cancelled or failed verification. Stock was not deducted.');
    }
  }, [paymentOutcome, paymentTxnId, paymentReceiptToken]);

  async function handlePayuCheckout(e) {
    e.preventDefault();
    if (!customerName.trim() || !email.trim() || !phone.trim() || !inStockLines.length) {
      setOrderError('Please enter your name, email, phone number, and at least one in-stock item.');
      return;
    }
    if (deliveryMethod === 'shipping') {
      if (!addressLine1.trim() || !city.trim() || !stateName.trim() || !/^\d{6}$/.test(pincode.trim())) {
        setOrderError('Please enter your complete shipping address including a valid 6-digit PIN code.');
        return;
      }
    }
    setOrderBusy(true);
    setOrderError('');
    try {
      const res = await fetch(apiUrl('/api/payments/payu/initiate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          deliveryMethod,
          shippingAddress:
            deliveryMethod === 'shipping'
              ? {
                  addressLine1: addressLine1.trim(),
                  addressLine2: addressLine2.trim(),
                  city: city.trim(),
                  state: stateName.trim(),
                  pincode: pincode.trim(),
                }
              : null,
          returnOrigin: window.location.origin,
          expectedTotal: billableTotal,
          items: inStockLines.map((l) => ({ slug: l.product.slug, quantity: l.quantity })),
        }),
      });
      const data = await res.json();
      if (res.status === 409 && data.code === 'PRICE_CHANGED') {
        const refreshed = await fetchLiveProductMap({ force: true });
        setLiveMapOverride(refreshed.map);
        throw new Error(data.error);
      }
      if (!res.ok) throw new Error(data.error || 'Unable to initiate PayU payment.');

      const form = document.createElement('form');
      form.method = 'POST';
      form.action = data.actionUrl;
      for (const [k, v] of Object.entries(data.fields || {})) {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = k;
        input.value = String(v ?? '');
        form.appendChild(input);
      }
      document.body.appendChild(form);
      form.submit();
    } catch (err) {
      setOrderError(err.message || 'Unable to start PayU checkout.');
      setOrderBusy(false);
    }
  }

  async function handlePlaceOrder(e) {
    e.preventDefault();
    const contact = `${phone.trim()}${email.trim() ? ` / ${email.trim()}` : ''}`;
    if (!customerName.trim() || !contact || !inStockLines.length) {
      setOrderError('Please enter your name, phone/email, and at least one in-stock item.');
      return;
    }
    setOrderBusy(true);
    setOrderError('');
    try {
      const res = await fetch(apiUrl('/api/orders'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey,
          customerName: customerName.trim(),
          contact,
          notes: notes.trim(),
          expectedTotal: billableTotal,
          items: inStockLines.map((l) => ({ slug: l.product.slug, quantity: l.quantity })),
        }),
      });
      const data = await res.json();
      if (res.status === 409 && data.code === 'PRICE_CHANGED') {
        const refreshed = await fetchLiveProductMap({ force: true });
        setLiveMapOverride(refreshed.map);
        throw new Error(data.error);
      }
      if (!res.ok) throw new Error(data.error || 'Unable to place order.');
      setOrderResult(data.order);
      for (const l of inStockLines) setQuantity(l.product.slug, 0);
      setIdempotencyKey(`hp-ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    } catch (err) {
      setOrderError(err.message || 'Order failed.');
    } finally {
      setOrderBusy(false);
    }
  }

  const showFailedBanner =
    !dismissedFailedBanner && (paymentOutcome === 'failed' || Boolean(orderError));

  return (
    <Frame
      title="Enquiry cart"
      empty={
        !lines.length &&
        (paymentOutcome === 'success' ? (
          <div className="space-y-6">
            {verifiedReceipt ? (
              <>
                <OrderStatusBanner
                  status="confirmed"
                  title="Order Confirmed & Payment Received"
                  message="Your PayU payment has been verified by our server and product stock has been updated."
                  referenceId={verifiedReceipt.txnid || paymentTxnId || 'Confirmed'}
                />
                <OrderInvoice order={verifiedReceipt} />
              </>
            ) : receiptLoading ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                Verifying your payment and loading your tax invoice…
              </div>
            ) : (
              <OrderStatusBanner
                status={receiptError ? 'failed' : 'confirmed'}
                title={
                  receiptError
                    ? 'Payment Verification Required'
                    : 'Order Status Check'
                }
                message={
                  receiptError ||
                  'Please verify your order in Track Order using your Transaction ID and registered email or phone.'
                }
                referenceId={paymentTxnId || undefined}
              />
            )}
            <div className="text-center">
              <Link
                to={`/orders${paymentTxnId ? `?txnid=${encodeURIComponent(paymentTxnId)}` : ''}`}
                className="text-sm font-semibold text-electric-700 hover:underline"
              >
                Open Order History &amp; Tracking →
              </Link>
            </div>
          </div>
        ) : orderResult ? (
          <OrderStatusBanner
            status="confirmed"
            title="Order Confirmed & Central Stock Updated"
            message="Your order has been confirmed and stock has been updated."
            referenceId={`${orderResult._id} (${orderResult.idempotencyKey})`}
          />
        ) : showFailedBanner ? (
          <OrderStatusBanner
            status="failed"
            title="Payment Failed — Order Not Confirmed"
            message={
              orderError ||
              'PayU payment was cancelled or failed verification. Your product stock was NOT reduced.'
            }
            referenceId={paymentTxnId || undefined}
            onDismiss={() => {
              setDismissedFailedBanner(true);
              setOrderError('');
            }}
          />
        ) : (
          'Add components to request one combined quote or place an order.'
        ))
      }
    >
      {showFailedBanner && lines.length > 0 && (
        <div className="mb-6">
          <OrderStatusBanner
            status="failed"
            title="Payment Failed — Order Not Confirmed"
            message={
              orderError ||
              'PayU payment was cancelled or failed verification. Your product stock was NOT reduced.'
            }
            referenceId={paymentTxnId || undefined}
            onDismiss={() => {
              setDismissedFailedBanner(true);
              setOrderError('');
            }}
          />
        </div>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[1.7fr_1fr]">
        <section
          aria-label="Selected components"
          className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white px-5"
        >
          {lines.map(({ product: p, quantity: q }) => {
            const stockBadge = getStockBadgeInfo(p);
            const unitPrice = Number(p.effectivePrice ?? p.price) || 0;
            return (
              <div key={p.slug} className="flex flex-wrap items-center gap-4 py-5">
                <Link to={'/products/' + p.slug} className="flex flex-1 basis-56 items-center gap-4">
                  <img src={p.image} alt="" className="size-16 object-contain" />
                  <div>
                    <strong>{p.name}</strong>
                    <p className="text-sm text-slate-600">
                      {money.format(unitPrice)} each
                      {p.onSale && p.regularPrice ? (
                        <span className="ml-2 text-xs text-slate-400 line-through">
                          {money.format(p.regularPrice)}
                        </span>
                      ) : null}
                    </p>
                    <p
                      className={`mt-0.5 text-xs font-semibold ${
                        stockBadge.tone === 'in_stock'
                          ? 'text-teal-700'
                          : stockBadge.tone === 'unavailable'
                          ? 'text-amber-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {stockBadge.label}
                    </p>
                    {p.liveStockVerified && p.isInStock && q > p.stockQty && (
                      <p className="mt-0.5 text-xs font-semibold text-rose-700">
                        Only {p.stockQty} left — reduce quantity to order
                      </p>
                    )}
                  </div>
                </Link>
                <Quantity key={q} product={p} quantity={q} />
                <strong className="min-w-20 text-right">{money.format(q * unitPrice)}</strong>
                <button
                  className="p-2 text-slate-600 hover:text-red-700"
                  aria-label={'Remove ' + p.name}
                  onClick={() => setQuantity(p.slug, 0)}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            );
          })}
        </section>
        <aside className="project-panel space-y-4">
          <h2 className="text-lg font-bold">Order Summary</h2>
          <div className="space-y-1.5 text-sm" role="status">
            <p className="flex justify-between gap-2 text-slate-700">
              <span>
                Subtotal ({billableUnits} in-stock {billableUnits === 1 ? 'unit' : 'units'})
              </span>
              <strong>{money.format(billableSubtotal)}</strong>
            </p>
            <p className="flex justify-between gap-2 text-slate-700">
              <span>
                {deliveryMethod === 'pickup' ? 'Store Pickup (Rajapalayam)' : 'Courier Delivery'}
              </span>
              <strong>{shippingFee === 0 ? 'FREE' : money.format(shippingFee)}</strong>
            </p>
            {deliveryMethod === 'shipping' && billableSubtotal > 0 && billableSubtotal < SHIPPING_CONFIG.freeShippingThresholdINR && (
              <p className="text-xs text-teal-700">
                Add {money.format(SHIPPING_CONFIG.freeShippingThresholdINR - billableSubtotal)} more for free shipping.
              </p>
            )}
            <p className="flex justify-between gap-2 border-t border-slate-200 pt-2 text-base font-bold text-navy-900">
              <span>Grand Total</span>
              <span>{money.format(billableTotal)}</span>
            </p>
          </div>
          {outOfStockLines.length > 0 && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Excluded from billing (out of stock):{' '}
              <strong>{outOfStockLines.map((l) => l.product.name).join(', ')}</strong>.
            </p>
          )}

          <form
            onSubmit={allowPayuOnline ? handlePayuCheckout : handlePlaceOrder}
            className="space-y-3 border-t border-slate-200 pt-4"
          >
            <h3 className="text-sm font-bold text-slate-900">
              {allowPayuOnline ? 'Delivery & Online Payment (PayU)' : 'Delivery & Order Confirmation'}
            </h3>

            {/* Delivery vs Store Pickup */}
            <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setDeliveryMethod('shipping')}
                className={`rounded-xl border px-3 py-2 text-center transition ${
                  deliveryMethod === 'shipping'
                    ? 'border-electric-600 bg-electric-50 text-electric-700'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                Courier Delivery
              </button>
              <button
                type="button"
                onClick={() => setDeliveryMethod('pickup')}
                className={`rounded-xl border px-3 py-2 text-center transition ${
                  deliveryMethod === 'pickup'
                    ? 'border-electric-600 bg-electric-50 text-electric-700'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                Store Pickup (Free)
              </button>
            </div>

            {deliveryMethod === 'pickup' && (
              <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                Pickup at <strong>{STORE_PICKUP_INFO.locationName}</strong>: {STORE_PICKUP_INFO.address}
              </p>
            )}

            <input
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Your full name"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="email"
              required={allowPayuOnline}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone number"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />

            {deliveryMethod === 'shipping' && (
              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <p className="text-xs font-semibold text-slate-700">Shipping Address</p>
                <input
                  type="text"
                  required
                  value={addressLine1}
                  onChange={(e) => setAddressLine1(e.target.value)}
                  placeholder="Door No. / Street Address"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={addressLine2}
                  onChange={(e) => setAddressLine2(e.target.value)}
                  placeholder="Area / Landmark (optional)"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City / Town"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="State"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="6-digit PIN Code"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            )}

            {orderError && (
              <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {orderError}
              </p>
            )}
            <button
              type="submit"
              disabled={!payuStatus.loaded || orderBusy || inStockLines.length === 0}
              className="project-btn w-full disabled:opacity-50"
            >
              {!payuStatus.loaded
                ? 'Checking payment gateway…'
                : inStockLines.length === 0
                ? 'No in-stock items to bill'
                : orderBusy
                ? 'Validating stock…'
                : allowPayuOnline
                ? `Pay ${money.format(billableTotal)} via PayU`
                : `Confirm Order (${money.format(billableTotal)})`}
            </button>

            <p className="text-[11px] leading-relaxed text-slate-500">
              By placing an order you agree to our{' '}
              <Link to="/terms-and-conditions" className="text-electric-700 underline">
                Terms
              </Link>
              ,{' '}
              <Link to="/shipping-policy" className="text-electric-700 underline">
                Shipping Policy
              </Link>
              ,{' '}
              <Link to="/refund-return-policy" className="text-electric-700 underline">
                Refund Policy
              </Link>{' '}
              and{' '}
              <Link to="/privacy-policy" className="text-electric-700 underline">
                Privacy Policy
              </Link>
              .
            </p>
          </form>
        </aside>
      </div>
    </Frame>
  );
}
