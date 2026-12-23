import { ProductActions } from '../features/shop/Shop';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Cpu, Mail, MessageSquare, CheckCircle2, XCircle } from 'lucide-react';
import { products, categories } from '../data/products';
import { siteInfo } from '../data/siteInfo';
import ProductCard from '../components/products/ProductCard';
import MissingInfoNotice from '../components/common/MissingInfoNotice';

export default function ProductDetailPage() {
  const { slug } = useParams();
  const [imgError, setImgError] = useState(false);

  const product = (products || []).find((p) => p.slug === slug);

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

  const priceLabel =
    product.formattedPrice ||
    (typeof product.price === 'number' ? `₹${product.price.toFixed(2)}` : 'Price on enquiry');

  const productCategories = (product.categories || [])
    .map((cSlug) => categories?.find((c) => c.slug === cSlug) || { slug: cSlug, name: cSlug })
    .filter(Boolean);

  const relatedProducts = (products || [])
    .filter(
      (p) =>
        p.slug !== product.slug &&
        (p.categories || []).some((c) => (product.categories || []).includes(c))
    )
    .slice(0, 4);

  const hasImage = Boolean(product.image) && !imgError;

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
          {/* Product Image */}
          <div className="lg:col-span-6">
            <div className="flex aspect-square max-h-80 w-full items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-surface p-6 sm:max-h-none sm:rounded-3xl sm:p-8">
              {hasImage ? (
                <img
                  src={product.image}
                  alt={product.name}
                  onError={() => setImgError(true)}
                  className="h-full w-full object-contain mix-blend-multiply"
                />
              ) : (
                <div className="flex flex-col items-center gap-3 text-slate-400">
                  <Cpu className="h-16 w-16 stroke-[1.25]" aria-hidden="true" />
                  <span className="text-sm font-medium">Product image pending verification</span>
                </div>
              )}
            </div>
          </div>

          {/* Product Details */}
          <div className="lg:col-span-6">
            {productCategories.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {productCategories.map((cat) => (
                  <Link
                    key={cat.slug}
                    to={`/products?category=${encodeURIComponent(cat.slug)}`}
                    className="rounded-full bg-electric-50 px-3 py-1 text-xs font-semibold text-electric-600 hover:bg-electric-100"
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
              <span className="font-display text-3xl font-bold text-navy-900">{priceLabel}</span>

              {typeof product.isInStock === 'boolean' && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                    product.isInStock
                      ? 'bg-teal-50 text-teal-700 ring-1 ring-teal-600/20'
                      : 'bg-slate-100 text-slate-600 ring-1 ring-slate-300'
                  }`}
                >
                  {product.isInStock ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      In Stock
                    </>
                  ) : (
                    <>
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Out of Stock
                    </>
                  )}
                </span>
              )}
            </div>

            <p className="mt-3 text-xs text-slate-500">
              Price and stock as of {siteInfo.catalogSnapshotDate}. Please confirm before ordering.
            </p>

            {product.description && (
              <p className="mt-5 leading-relaxed text-slate-700">{product.description}</p>
            )}
            {product.specs?.length ? (
                <dl className="mt-3 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-surface">
                  {product.specs.map((spec) => (
                    <div key={spec.label} className="grid grid-cols-3 gap-4 px-4 py-3 text-sm">
                      <dt className="font-medium text-slate-600">{spec.label}</dt>
                      <dd className="col-span-2 font-medium text-navy-900">{spec.value}</dd>
                    </div>
                  ))}
                </dl>
            ) : (
              <MissingInfoNotice
                className="mt-5"
                description="Specifications are not listed. Ask us about dimensions, connections or compatibility with your project."
              />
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

            <div className="mt-6 rounded-2xl border border-slate-200 bg-surface p-4 text-sm text-slate-700">
              <p className="font-semibold text-navy-900">Building a student or lab project?</p>
              <p className="mt-1 text-slate-600">
                Include your full component list on the{' '}
                <Link to="/contact" className="font-semibold text-electric-700 hover:underline">
                  Contact page
                </Link>{' '}
                or call{' '}
                <a href={siteInfo.phoneHref} className="font-semibold text-navy-900 hover:underline">
                  {siteInfo.phoneDisplay}
                </a>{' '}
                to confirm stock before ordering.
              </p>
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
      </div>
    </div>
  );
}
