import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  Mail,
  Plus,
  Printer,
  ShoppingCart,
  Trash2,
  Wrench,
} from 'lucide-react';
import { products } from '../data/products';
import { siteInfo } from '../data/siteInfo';
import { useShop } from '../features/shop/Shop';

const TEMPLATES = [
  {
    id: 'obstacle-robot',
    name: 'Obstacle Avoidance Robot',
    category: 'Robotics',
    slugs: [
      'arduino-nano-board',
      '4-chasse-vehicle-set',
      'l298n-module',
      'ultra-sonic-sensor',
      'servo-small',
      '18650-battery',
      'double-holder',
    ],
  },
  {
    id: 'line-follower',
    name: 'Line-Following Robot',
    category: 'Robotics',
    slugs: [
      'arduino-nano-board',
      '2-chasse-vehicle-set',
      'l298n-module',
      'ir-sensor',
      '18650-battery',
      'double-holder',
    ],
  },
  {
    id: 'smart-irrigation',
    name: 'Smart Irrigation System',
    category: 'IoT & Agriculture',
    slugs: [
      'node-mcu',
      'soil-moisture-sensor',
      'water-pump',
      '5v-relay',
      'bread-board',
      'male-to-female',
    ],
  },
  {
    id: 'iot-home',
    name: 'IoT Home Automation',
    category: 'IoT',
    slugs: ['esp32', '4-channel-relay', 'dht-11-sensor', 'motion-sensor', 'oled-display'],
  },
  {
    id: 'temp-monitor',
    name: 'Temperature Monitoring System',
    category: 'Monitoring',
    slugs: ['arduino-nano-board', 'ds-18b-20', 'lcd-display', '12c-module', 'buzzer'],
  },
  {
    id: 'water-level',
    name: 'Automatic Water-Level Controller',
    category: 'Automation',
    slugs: ['arduino-nano-board', 'ultra-sonic-sensor', '5v-relay', 'water-pump', 'buzzer'],
  },
];

const productBySlug = new Map(products.map((p) => [p.slug, p]));

const GROUPS = [
  { label: 'Microcontrollers', cat: 'micro-controller-boards' },
  { label: 'Sensors', cat: 'sensors' },
  { label: 'Motors & Drivers', cat: 'motors-drivers-pumps' },
  { label: 'Displays & Modules', cat: 'electronic-modules-and-displays' },
  { label: 'Power Supplies', cat: 'power-supplies' },
];

export default function ProjectBuilderPage() {
  const { add } = useShop();
  const [projectTitle, setProjectTitle] = useState('Custom Electronics Project');
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [bom, setBom] = useState([]);
  const [addedToCart, setAddedToCart] = useState(false);

  const loadTemplate = (tpl) => {
    setSelectedTemplate(tpl.id);
    setProjectTitle(tpl.name);
    setAddedToCart(false);
    setBom(
      tpl.slugs
        .map((slug) => productBySlug.get(slug))
        .filter(Boolean)
        .map((p) => ({ product: p, quantity: 1 }))
    );
  };

  const addPart = (slug) => {
    const prod = productBySlug.get(slug);
    if (!prod) return;
    setAddedToCart(false);
    setBom((prev) => {
      const existing = prev.find((row) => row.product.slug === slug);
      if (existing) {
        return prev.map((row) =>
          row.product.slug === slug ? { ...row, quantity: row.quantity + 1 } : row
        );
      }
      return [...prev, { product: prod, quantity: 1 }];
    });
  };

  const updateQty = (slug, qty) => {
    const n = Math.max(1, Math.min(100, Number(qty) || 1));
    setBom((prev) => prev.map((r) => (r.product.slug === slug ? { ...r, quantity: n } : r)));
  };

  const removePart = (slug) => {
    setBom((prev) => prev.filter((r) => r.product.slug !== slug));
  };

  const totalEstimate = useMemo(
    () =>
      bom.reduce(
        (sum, r) => sum + (typeof r.product.price === 'number' ? r.product.price * r.quantity : 0),
        0
      ),
    [bom]
  );

  // Rule-based compatibility & completeness checks
  const compatibilityWarnings = useMemo(() => {
    const slugs = new Set(bom.map((r) => r.product.slug));
    const warnings = [];
    const hasMotorOrPump =
      slugs.has('bo-motor') ||
      slugs.has('toy-motor') ||
      slugs.has('water-pump') ||
      slugs.has('4-chasse-vehicle-set') ||
      slugs.has('2-chasse-vehicle-set');
    const hasDriverOrRelay =
      slugs.has('l298n-module') ||
      slugs.has('l293d-big-driver') ||
      slugs.has('5v-relay') ||
      slugs.has('2-channel-relay') ||
      slugs.has('4-channel-relay') ||
      slugs.has('5v-opto-relay');

    if (hasMotorOrPump && !hasDriverOrRelay) {
      warnings.push(
        'Motors or pumps detected without a motor driver (L298N) or relay module — microcontrollers cannot drive motors directly.'
      );
    }
    const hasController = bom.some((r) =>
      r.product.categories?.includes('micro-controller-boards')
    );
    if (bom.length > 0 && !hasController) {
      warnings.push('No microcontroller board selected yet (e.g., Arduino Nano, NodeMCU, ESP32).');
    }
    const outOfStock = bom.filter((r) => !r.product.isInStock);
    if (outOfStock.length > 0) {
      warnings.push(
        `${outOfStock.length} selected item(s) are marked Out of Stock in the ${siteInfo.catalogSnapshotDate} snapshot.`
      );
    }
    return warnings;
  }, [bom]);

  const exportCsv = () => {
    const header = ['SKU/Slug', 'Component Name', 'Quantity', 'Unit Price (INR)', 'Stock Status'];
    const rows = bom.map((r) => [
      r.product.slug,
      `"${r.product.name.replace(/"/g, '""')}"`,
      r.quantity,
      r.product.price ?? '',
      r.product.isInStock ? 'In Stock' : 'Out of Stock',
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'project'}-bom.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const addAllInStockToCart = () => {
    for (const r of bom) {
      if (r.product.isInStock) {
        add(r.product.slug, r.quantity);
      }
    }
    setAddedToCart(true);
  };

  const emailHref = useMemo(() => {
    const lines = [
      `Project Builder BOM: ${projectTitle}`,
      '',
      ...bom.map(
        (r) =>
          `- ${r.product.name} x ${r.quantity} (${r.product.formattedPrice || 'Price on enquiry'})`
      ),
      '',
      `Estimated Component Sum (${siteInfo.catalogSnapshotDate} snapshot): ₹${totalEstimate.toLocaleString(
        'en-IN',
        { minimumFractionDigits: 2, maximumFractionDigits: 2 }
      )}`,
    ];
    return `mailto:${siteInfo.email}?subject=${encodeURIComponent(
      `Project Builder BOM: ${projectTitle}`
    )}&body=${encodeURIComponent(lines.join('\r\n'))}`;
  }, [projectTitle, bom, totalEstimate]);

  return (
    <div className="bg-surface py-10 sm:py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-electric-700">
              <Wrench className="h-4 w-4" aria-hidden="true" />
              Smart Project Builder
            </span>
            <h1 className="mt-1 font-display text-3xl font-bold text-navy-900 sm:text-4xl">
              Build Your Electronics BOM
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
              Pick a rule-based starter template or assemble your own controller, sensors, drivers,
              and displays using verified parts from our catalog.
            </p>
          </div>
          <Link
            to="/projects/custom"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 hover:border-electric-600"
          >
            Need a Custom Turnkey Build?
          </Link>
        </div>

        {/* Starter Templates */}
        <div className="mt-8">
          <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-slate-600">
            Starter Project Templates
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => loadTemplate(tpl)}
                className={`rounded-2xl border p-4 text-left transition ${
                  selectedTemplate === tpl.id
                    ? 'border-electric-600 bg-electric-50/60 ring-1 ring-electric-600'
                    : 'border-slate-200 bg-white hover:border-electric-500/40'
                }`}
              >
                <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-700">
                  {tpl.category}
                </span>
                <p className="mt-1 font-display text-base font-bold text-navy-900">{tpl.name}</p>
                <p className="mt-1 text-xs text-slate-600">{tpl.slugs.length} matched parts</p>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          {/* Component Pickers */}
          <div className="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
            <h2 className="font-display text-lg font-bold text-navy-900">Add Parts by Category</h2>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Project Name
              <input
                type="text"
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm font-normal text-slate-900"
              />
            </label>

            {GROUPS.map((grp) => {
              const opts = products.filter((p) => p.categories?.includes(grp.cat));
              return (
                <div key={grp.cat} className="border-t border-slate-100 pt-3">
                  <label className="block text-xs font-semibold text-navy-900">
                    {grp.label}
                    <div className="mt-1.5 flex gap-2">
                      <select
                        id={`select-${grp.cat}`}
                        defaultValue={opts[0]?.slug || ''}
                        className="w-full min-w-0 max-w-full flex-1 rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm font-normal"
                      >
                        {opts.map((o) => (
                          <option key={o.slug} value={o.slug}>
                            {o.name} ({o.formattedPrice})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          const el = document.getElementById(`select-${grp.cat}`);
                          if (el?.value) addPart(el.value);
                        }}
                        aria-label={`Add from ${grp.label}`}
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-navy-900 px-3 py-2 text-xs font-semibold text-white hover:bg-electric-600"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Add
                      </button>
                    </div>
                  </label>
                </div>
              );
            })}
          </div>

          {/* Live Bill of Materials */}
          <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-navy-900">
                  Bill of Materials: {projectTitle}
                </h2>
                <p className="text-xs text-slate-600">
                  {bom.length} component{bom.length === 1 ? '' : 's'} &middot; Snapshot{' '}
                  {siteInfo.catalogSnapshotDate}
                </p>
              </div>
              <div className="text-right">
                <span className="block text-[11px] text-slate-500">Estimated Total</span>
                <span className="font-display text-2xl font-bold tabular-nums text-navy-900">
                  ₹
                  {totalEstimate.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
            </div>

            {compatibilityWarnings.length > 0 && (
              <div className="mt-4 space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
                {compatibilityWarnings.map((w) => (
                  <p key={w} className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                    <span>{w}</span>
                  </p>
                ))}
              </div>
            )}

            {bom.length === 0 ? (
              <div className="py-14 text-center text-sm text-slate-500">
                <Cpu className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true" />
                <p className="mt-2 font-medium text-navy-900">Your BOM is empty</p>
                <p className="mt-1">Choose a starter template above or add parts on the left.</p>
              </div>
            ) : (
              <>
                <ul className="mt-4 divide-y divide-slate-100">
                  {bom.map(({ product, quantity }) => (
                    <li
                      key={product.slug}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/products/${product.slug}`}
                          className="font-semibold text-navy-900 hover:text-electric-700"
                        >
                          {product.name}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {product.formattedPrice} each &middot;{' '}
                          <span className={product.isInStock ? 'text-teal-700' : 'text-rose-700'}>
                            {product.isInStock ? 'In Stock' : 'Out of Stock'}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="1"
                          max="100"
                          value={quantity}
                          onChange={(e) => updateQty(product.slug, e.target.value)}
                          aria-label={`Quantity for ${product.name}`}
                          className="w-16 rounded-lg border border-slate-200 bg-surface px-2 py-1 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => removePart(product.slug)}
                          aria-label={`Remove ${product.name}`}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-100 pt-5 print:hidden">
                  <button
                    type="button"
                    onClick={addAllInStockToCart}
                    className="inline-flex items-center gap-2 rounded-xl bg-electric-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-electric-700"
                  >
                    <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                    Add In-Stock Parts to Cart
                  </button>
                  <button
                    type="button"
                    onClick={exportCsv}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 hover:border-navy-900"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Export CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 hover:border-navy-900"
                  >
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    Print / Save PDF
                  </button>
                  <a
                    href={emailHref}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 hover:border-navy-900"
                  >
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    Email BOM Quote
                  </a>
                </div>

                {addedToCart && (
                  <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Added in-stock parts to your{' '}
                    <Link to="/cart" className="underline">
                      Cart
                    </Link>
                    .
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
