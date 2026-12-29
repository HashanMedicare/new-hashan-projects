import { Link } from 'react-router-dom';

export default function OrderStatusBanner({
  status, // 'confirmed' | 'failed'
  title,
  message,
  referenceId,
  onDismiss,
}) {
  const isConfirmed = status === 'confirmed';

  return (
    <div
      role={isConfirmed ? 'status' : 'alert'}
      aria-live="polite"
      className={`relative overflow-hidden rounded-2xl border p-6 shadow-sm ${
        isConfirmed
          ? 'animate-order-pop border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-teal-50 text-emerald-950'
          : 'animate-order-shake border-rose-200 bg-gradient-to-br from-rose-50 via-white to-amber-50 text-rose-950'
      }`}
    >
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <div className="relative flex size-14 shrink-0 items-center justify-center">
          <span
            aria-hidden="true"
            className={`animate-ring-pulse absolute inset-0 rounded-full ${
              isConfirmed ? 'bg-emerald-300/60' : 'bg-rose-300/60'
            }`}
          />
          <svg
            viewBox="0 0 52 52"
            className={`relative size-14 ${
              isConfirmed ? 'text-emerald-600' : 'text-rose-600'
            }`}
            aria-hidden="true"
          >
            <circle
              cx="26"
              cy="26"
              r="23"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              className="opacity-25"
            />
            <circle
              cx="26"
              cy="26"
              r="23"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              className="animate-stroke-draw"
            />
            {isConfirmed ? (
              <path
                d="M16 27l7 7 14-15"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="animate-stroke-draw"
              />
            ) : (
              <path
                d="M18 18l16 16M34 18L18 34"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinecap="round"
                className="animate-stroke-draw"
              />
            )}
          </svg>
        </div>

        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-bold tracking-tight">
            {title}
          </p>
          <p className="mt-1 text-sm opacity-90">{message}</p>
          {referenceId && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white/80 px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ring-black/10">
              <span>Ref / Txn ID:</span>
              <code className="font-mono">{referenceId}</code>
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2.5">
            {isConfirmed ? (
              <>
                <Link
                  to="/products"
                  className="inline-flex items-center rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
                >
                  Continue Shopping
                </Link>
                <Link
                  to="/shop-by-project"
                  className="inline-flex items-center rounded-xl border border-emerald-300 bg-white px-4 py-2 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-50"
                >
                  Shop by Project
                </Link>
              </>
            ) : (
              onDismiss && (
                <button
                  type="button"
                  onClick={onDismiss}
                  className="inline-flex items-center rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-700"
                >
                  Try Payment Again
                </button>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
