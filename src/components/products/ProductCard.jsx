import { ProductActions } from '../../features/shop/Shop';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Cpu, ArrowUpRight, MessageSquare } from 'lucide-react';
import { getStockBadgeInfo } from '../../services/liveCatalog';

const CATEGORY_LABELS = {
  sensors: 'Sensors',
  'power-supplies': 'Power & Batteries',
  '3d-parts': '3D Parts',
  'micro-controller-boards': 'Microcontrollers',
  'motors-drivers-pumps': 'Motors & Drivers',
  'electronic-modules-and-displays': 'Modules & Displays',
  'electric-vehicle-parts': 'EV Parts',
};

export default function ProductCard({ product }) {
  const [imgError, setImgError] = useState(false);

  const hasImage = Boolean(product?.image) && !imgError;
  const displayPrice =
    typeof product?.effectivePrice === 'number' ? product.effectivePrice : product?.price;
  const priceLabel =
    typeof displayPrice === 'number'
      ? `₹${displayPrice.toLocaleString('en-IN')}`
      : product?.formattedPrice || 'Price on enquiry';
  const regularPriceLabel =
    product?.onSale && typeof product?.regularPrice === 'number'
      ? `₹${product.regularPrice.toLocaleString('en-IN')}`
      : null;
  const stockBadge = getStockBadgeInfo(product);
  const inStock = stockBadge.tone === 'in_stock';
  const primaryCategory = product?.categories?.[0];
  const categoryLabel = primaryCategory ? CATEGORY_LABELS[primaryCategory] || primaryCategory : null;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs ring-1 ring-transparent transition-all duration-200 hover:-translate-y-1 hover:border-electric-500/40 hover:shadow-xl hover:shadow-navy-900/8 hover:ring-electric-500/15">
      <Link
        to={`/products/${product.slug}`}
        className="relative flex aspect-[5/4] items-center justify-center overflow-hidden bg-gradient-to-b from-surface via-slate-50 to-slate-100/80 px-3 pb-3 pt-9 sm:px-5 sm:pb-4 sm:pt-11"
      >
        {hasImage ? (
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            onError={() => setImgError(true)}
            className="h-full w-full object-contain mix-blend-multiply transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
            <Cpu className="h-10 w-10 stroke-[1.5]" aria-hidden="true" />
            <span className="text-xs font-medium">Image pending</span>
          </div>
        )}

        <span
          className={`absolute left-2 top-2 inline-flex max-w-[calc(100%-1rem)] items-center gap-1 truncate rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide backdrop-blur-xs sm:left-3 sm:top-3 sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-[11px] ${
            stockBadge.tone === 'in_stock'
              ? 'bg-teal-50/95 text-teal-800 ring-1 ring-teal-600/25'
              : stockBadge.tone === 'unavailable'
              ? 'bg-amber-50/95 text-amber-800 ring-1 ring-amber-300'
              : 'bg-slate-100/95 text-slate-700 ring-1 ring-slate-300'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              stockBadge.tone === 'in_stock'
                ? 'bg-teal-600'
                : stockBadge.tone === 'unavailable'
                ? 'bg-amber-500'
                : 'bg-slate-400'
            }`}
            aria-hidden="true"
          />
          {stockBadge.label}
        </span>
        {product?.isSecondHand && (
          <span className="absolute right-3 top-3 rounded-full bg-amber-100/95 px-2.5 py-1 text-[11px] font-semibold text-amber-900 ring-1 ring-amber-300">
            {product.condition || 'Second-Hand'}
          </span>
        )}
        {product?.onSale && (
          <span className="absolute bottom-3 left-3 rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-xs">
            {product.discountPercent > 0 ? `${product.discountPercent}% OFF` : 'SALE'}
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col justify-between p-3 sm:p-5">
        <div>
          {categoryLabel && (
            <span className="mb-1 inline-block text-[10px] font-semibold uppercase tracking-wider text-electric-700 sm:mb-1.5 sm:text-[11px]">
              {categoryLabel}
            </span>
          )}
          <Link to={`/products/${product.slug}`} className="block">
            <h3 className="line-clamp-2 font-display text-xs font-semibold leading-snug text-navy-900 transition-colors group-hover:text-electric-600 sm:text-base">
              {product.name}
            </h3>
          </Link>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 pt-2.5 sm:mt-4 sm:gap-2 sm:pt-3.5">
          <div className="flex items-baseline gap-1.5 sm:gap-2">
            <span className="font-display text-sm font-bold tabular-nums text-navy-900 sm:text-lg">
              {priceLabel}
            </span>
            {regularPriceLabel && (
              <span className="text-xs text-slate-400 line-through">{regularPriceLabel}</span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <Link
              to={`/contact?product=${encodeURIComponent(product.slug)}`}
              aria-label={`Enquire about ${product.name}`}
              title={`Enquire about ${product.name}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-electric-600 hover:bg-electric-50 hover:text-electric-600"
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              to={`/products/${product.slug}`}
              className="inline-flex items-center gap-1 rounded-lg bg-electric-50 px-2 py-1.5 text-[11px] font-semibold text-electric-700 transition hover:bg-electric-600 hover:text-white sm:px-3 sm:text-xs"
            >
              Details
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
        <ProductActions product={product} />
      </div>
    </article>
  );
}
