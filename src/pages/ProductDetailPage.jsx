import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Cpu,
  FileText,
  Mail,
  MessageSquare,
  Star,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import { products, categories } from '../data/products';
import { siteInfo } from '../data/siteInfo';
import { ProductActions } from '../features/shop/Shop';
import ProductCard from '../components/products/ProductCard';
import MissingInfoNotice from '../components/common/MissingInfoNotice';
import { getRecentSlugs, recordRecentSlug } from '../services/recentlyViewed';
import { getMergedCatalogList, getStockBadgeInfo, mergeLiveProduct, useLiveCatalogState } from '../services/liveCatalog';

export default function ProductDetailPage() {
  const { slug } = useParams();
  const [imgError, setImgError] = useState(false);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('specs');

  const { liveMap, liveStatus } = useLiveCatalogState();
  const mergedCatalog = useMemo(
    () => getMergedCatalogList(products, liveMap, liveStatus),
    [liveMap, liveStatus]
  );
  const product = mergedCatalog.find((p) => p.slug === slug) || mergeLiveProduct(liveMap?.get(slug), liveMap, liveStatus);

  useEffect(() => {
    setImgError(false);
    setActiveImgIdx(0);
    setZoomOpen(false);
    setActiveTab('specs');
    if (product?.slug) {
      recordRecentSlug(product.slug);
    }
  }, [product?.slug]);

  useEffect(() => {
    if (!product) return;
    const siteOrigin = 'https://www.hashanprojects.in';
    const imageUrl = product.image
      ? /^https?:\/\//i.test(product.image)
        ? product.image
        : `${siteOrigin}${product.image.startsWith('/') ? '' : '/'}${product.image}`
      : undefined;
    const effectivePrice =
      typeof product.effectivePrice === 'number' ? product.effectivePrice : product.price;
    const productUrl = `${siteOrigin}/products/${product.slug}`;

    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'product-jsonld';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Product',
          name: product.name,
          sku: product.externalCode || product.sku || product.slug,
          description:
            product.description ||
            `${product.name} available at Hashan Projects for electronics builds and student projects.`,
          image: imageUrl,
          url: productUrl,
          itemCondition: product.isSecondHand
            ? 'https://schema.org/UsedCondition'
            : 'https://schema.org/NewCondition',
          offers: {
            '@type': 'Offer',
            url: productUrl,
            priceCurrency: 'INR',
            price: typeof effectivePrice === 'number' ? effectivePrice : undefined,
            availability: product.isInStock
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
            seller: {
              '@type': 'Organization',
              name: siteInfo.brandName,
            },
          },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${siteOrigin}/` },
            { '@type': 'ListItem', position: 2, name: 'Components', item: `${siteOrigin}/products` },
            { '@type': 'ListItem', position: 3, name: product.name, item: productUrl },
          ],
        },
      ],
    });
    document.getElementById('product-jsonld')?.remove();
    document.head.appendChild(script);
    return () => script.remove();
  }, [product]);

  useEffect(() => {
    if (!zoomOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setZoomOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [zoomOpen]);

  const recentlyViewed = useMemo(() => {
    const slugs = getRecentSlugs().filter((s) => s !== slug);
    return slugs
      .map((s) => mergedCatalog.find((p) => p.slug === s))
      .filter(Boolean)
      .slice(0, 4);
  }, [slug, mergedCatalog]);

  if (!product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
        <h1 className="font-display text-2xl font-bold text-navy-900">Product not found</h1>
        <p className="mt-2 text-sm text-slate-600">
          The component you are looking for could not be found in the catalog.
        </p>
        <Link
          to="/products"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-electric-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-electric-700"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to All Products
        </Link>
      </div>
    );
  }

  const galleryImages = useMemo(() => {
    if (Array.isArray(product.images) && product.images.length > 0) return product.images;
    return product.image ? [product.image] : [];
  }, [product]);

  const activeImage = galleryImages[activeImgIdx] || null;
  const hasImage = Boolean(activeImage) && !imgError;

  const priceLabel =
    product.formattedPrice ||
    (typeof product.price === 'number' ? `₹${product.price.toFixed(2)}` : 'Price on enquiry');

  const productCategories = (product.categories || [])
    .map((cSlug) => categories?.find((c) => c.slug === cSlug) || { slug: cSlug, name: cSlug })
    .filter(Boolean);

  const relatedProducts = mergedCatalog
    .filter(
      (p) =>
        p.slug !== product.slug &&
        (p.categories || []).some((c) => (product.categories || []).includes(c))
    )
    .slice(0, 4);

  return (
    <div className="bg-white py-10 sm:py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb & Back link */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <nav className="flex items-center gap-2 text-sm text-slate-600" aria-label="Breadcrumb">
            <Link to="/" className="hover:text-navy-900">
              Home
            </Link>
            <span aria-hidden="true">/</span>
            <Link to="/products" className="hover:text-navy-900">
              Products
            </Link>
            <span aria-hidden="true">/</span>
            <span className="truncate font-medium text-navy-900">{product.name}</span>
          </nav>

          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-electric-700 hover:text-electric-600"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            All Products
          </Link>
        </div>

        <div className="grid gap-10 lg:grid-cols-12">
          {/* Product Image & Gallery */}
          <div className="lg:col-span-6">
            <div className="group relative flex aspect-square max-h-80 w-full items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-surface p-6 sm:max-h-none sm:rounded-3xl sm:p-8">
              {hasImage ? (
                <>
                  <img
                    src={activeImage}
                    alt={product.name}
                    onError={() => setImgError(true)}
                    className="h-full w-full object-contain mix-blend-multiply transition-transform duration-300 group-hover:scale-105"
                  />
                  <button
                    type="button"
                    onClick={() => setZoomOpen(true)}
                    aria-label={`Zoom image of ${product.name}`}
                    className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-semibold text-navy-900 shadow-xs transition hover:border-electric-600 hover:text-electric-700"
                  >
                    <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                    Zoom
                  </button>
                </>
              ) : (
                <div className="flex flex-col items-center gap-3 text-slate-400">
                  <Cpu className="h-16 w-16 stroke-[1.25]" aria-hidden="true" />
                  <span className="text-sm font-medium">Product image pending verification</span>
                </div>
              )}
            </div>

            {galleryImages.length > 1 && (
              <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
                {galleryImages.map((src, idx) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => {
                      setActiveImgIdx(idx);
                      setImgError(false);
                    }}
                    aria-label={`View image ${idx + 1} of ${product.name}`}
                    className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border bg-surface p-1.5 transition ${
                      idx === activeImgIdx
                        ? 'border-electric-600 ring-2 ring-electric-600/20'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <img src={src} alt="" className="h-full w-full object-contain" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Details */}
          <div className="lg:col-span-6">
            {productCategories.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {productCategories.map((cat) => (
                  <Link
                    key={cat.slug}
                    to={`/products?category=${encodeURIComponent(cat.slug)}`}
                    className="rounded-full bg-electric-50 px-3 py-1 text-xs font-semibold text-electric-700 hover:bg-electric-100"
                  >
                    {cat.name}
                  </Link>
                ))}
              </div>
            )}

            <h1 className="mt-3 font-display text-3xl font-bold text-navy-900 sm:text-4xl">
              {product.name}
            </h1>

            <div className="mt-5 flex flex-wrap items-center gap-4 border-y border-slate-200 py-4">
              <span className="font-display text-3xl font-bold tabular-nums text-navy-900">
                {product?.onSale && typeof product?.effectivePrice === 'number'
                  ? `₹${product.effectivePrice.toLocaleString('en-IN')}`
                  : priceLabel}
              </span>
              {product?.onSale && typeof product?.regularPrice === 'number' && (
                <>
                  <span className="text-base text-slate-400 line-through">
                    ₹{product.regularPrice.toLocaleString('en-IN')}
                  </span>
                  <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-bold text-white">
                    {product.saleTitle || 'Year-End Sale'} · {product.discountPercent}% OFF
                  </span>
                </>
              )}
              {product?.isSecondHand && (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900 ring-1 ring-amber-300">
                  Second-Hand · {product.condition}
                </span>
              )}

              {(() => {
                const badge = getStockBadgeInfo(product);
                return (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                      badge.tone === 'in_stock'
                        ? 'bg-teal-50 text-teal-800 ring-1 ring-teal-600/20'
                        : badge.tone === 'unavailable'
                        ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-300'
                        : 'bg-slate-100 text-slate-700 ring-1 ring-slate-300'
                    }`}
                  >
                    {badge.tone === 'in_stock' ? (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {badge.label}
                  </span>
                );
              })()}
            </div>

            <p className="mt-3 text-xs text-slate-600">
              {liveStatus === 'live'
                ? 'Live inventory price and stock availability.'
                : 'Checking live inventory status.'}
            </p>

            {product?.isSecondHand && (
              <div className="mt-4 space-y-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-950">
                <p className="font-semibold">
                  Second-Hand Listing — Condition: {product.condition}
                </p>
                {product.conditionNotes && <p>Notes: {product.conditionNotes}</p>}
                {product.testingStatus && <p>Testing: {product.testingStatus}</p>}
                {product.warrantyTerms && <p>Warranty / Returns: {product.warrantyTerms}</p>}
              </div>
            )}

            {product.description && (
              <p className="mt-5 leading-relaxed text-slate-700">{product.description}</p>
            )}

            <ProductActions product={product} />

            {/* Enquiry Actions */}
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link
                to={`/contact?product=${encodeURIComponent(product.slug)}`}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-electric-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-electric-700 sm:w-auto"
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                Enquire About This Product
              </Link>
              <a
                href={`mailto:${siteInfo.email}?subject=${encodeURIComponent(
                  `Product Enquiry: ${product.name}`
                )}`}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-semibold text-navy-900 transition hover:border-navy-900 sm:w-auto"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                Direct Email
              </a>
            </div>

            {/* Structured Technical Info Tabs */}
            <div className="mt-8 border-t border-slate-200 pt-6">
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Product technical details">
                {[
                  { id: 'specs', label: 'Specifications' },
                  { id: 'datasheet', label: 'Datasheet & Pinout' },
                  { id: 'reviews', label: 'Customer Reviews' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === t.id}
                    onClick={() => setActiveTab(t.id)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                      activeTab === t.id
                        ? 'bg-navy-900 text-white'
                        : 'border border-slate-200 bg-surface text-slate-700 hover:border-electric-600'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="mt-4">
                {activeTab === 'specs' && (() => {
                  const combinedSpecs = [
                    ...(Array.isArray(product.specs) ? product.specs : []),
                    ...(product.operatingVoltage
                      ? [{ label: 'Operating Voltage', value: product.operatingVoltage }]
                      : []),
                    ...(product.pinDetails
                      ? [{ label: 'Pin Details', value: product.pinDetails }]
                      : []),
                    ...(product.dimensions
                      ? [{ label: 'Dimensions / Size', value: product.dimensions }]
                      : []),
                  ];
                  if (combinedSpecs.length > 0) {
                    return (
                      <dl className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-surface">
                        {combinedSpecs.map((spec) => (
                          <div key={spec.label} className="grid grid-cols-3 gap-4 px-4 py-3 text-sm">
                            <dt className="font-medium text-slate-600">{spec.label}</dt>
                            <dd className="col-span-2 font-medium text-navy-900">{spec.value}</dd>
                          </div>
                        ))}
                      </dl>
                    );
                  }
                  return (
                    <div className="rounded-2xl border border-slate-200 bg-surface p-4 text-sm text-slate-700">
                      <dl className="space-y-2">
                        {(product.externalCode || product.sku) && (
                          <div className="flex justify-between gap-4">
                            <dt className="text-slate-600">Part / SKU</dt>
                            <dd className="font-mono font-semibold text-navy-900">
                              {product.externalCode || product.sku}
                            </dd>
                          </div>
                        )}
                        <div className="flex justify-between gap-4">
                          <dt className="text-slate-600">Category</dt>
                          <dd className="font-medium text-navy-900">
                            {productCategories.map((c) => c.name).join(', ') || 'Electronics'}
                          </dd>
                        </div>
                      </dl>
                      <p className="mt-3 border-t border-slate-200 pt-3 text-xs text-slate-600">
                        Need operating voltage, pinout, or dimensions before ordering?{' '}
                        <a
                          href={`https://wa.me/${siteInfo.whatsappNumber || '919942431062'}?text=${encodeURIComponent(
                            `Hello Hashan Projects, please share specs/pinout for ${product.name}.`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-emerald-700 hover:underline"
                        >
                          Ask on WhatsApp &rarr;
                        </a>
                      </p>
                    </div>
                  );
                })()}

                {activeTab === 'datasheet' && (
                  <div className="space-y-3">
                    {product.datasheetUrl ? (
                      <a
                        href={product.datasheetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm font-semibold text-electric-700 hover:border-electric-600"
                      >
                        <FileText className="h-4 w-4" aria-hidden="true" />
                        Download Datasheet (PDF)
                      </a>
                    ) : (
                      <MissingInfoNotice description="Datasheet PDF and pinout diagram are not yet uploaded for this item. Contact Hashan Projects if you need pinout or wiring guidance." />
                    )}
                  </div>
                )}

                {activeTab === 'reviews' && (
                  <div className="rounded-2xl border border-slate-200 bg-surface p-4 text-sm text-slate-600">
                    <div className="flex items-center gap-2 font-semibold text-navy-900">
                      <Star className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      <span>Customer Reviews</span>
                    </div>
                    <p className="mt-1">
                      No verified customer reviews have been published for this component yet.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <section className="mt-16 border-t border-slate-200 pt-12">
            <h2 className="font-display text-2xl font-bold text-navy-900">Related Products</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
              {relatedProducts.map((item) => (
                <ProductCard key={item.id || item.slug} product={item} />
              ))}
            </div>
          </section>
        )}

        {/* Recently Viewed */}
        {recentlyViewed.length > 0 && (
          <section className="mt-14 border-t border-slate-200 pt-12" aria-labelledby="detail-recent-heading">
            <h2 id="detail-recent-heading" className="font-display text-2xl font-bold text-navy-900">
              Recently Viewed
            </h2>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
              {recentlyViewed.map((item) => (
                <li key={item.id || item.slug}>
                  <Link
                    to={`/products/${item.slug}`}
                    className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-surface p-3.5 shadow-xs transition hover:border-electric-500/40 hover:bg-white hover:shadow-md"
                  >
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-white p-1.5">
                      {item.image && (
                        <img
                          src={item.image}
                          alt={item.name}
                          loading="lazy"
                          className="h-full w-full object-contain mix-blend-multiply"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-semibold text-navy-900">
                        {item.name}
                      </p>
                      <p className="text-xs font-bold tabular-nums text-electric-700">
                        {item.formattedPrice}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {/* Image Zoom Lightbox */}
      {zoomOpen && hasImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Zoomed image of ${product.name}`}
          onClick={() => setZoomOpen(false)}
        >
          <div
            className="relative max-h-[90vh] max-w-2xl overflow-hidden rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              aria-label="Close zoom"
              className="absolute right-4 top-4 rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={activeImage}
              alt={product.name}
              className="max-h-[75vh] w-full object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
