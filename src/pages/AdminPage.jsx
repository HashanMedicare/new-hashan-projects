import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  Boxes,
  CheckCircle2,
  Cpu,
  Database,
  ExternalLink,
  FolderKanban,
  Layers,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Trash2,
} from 'lucide-react';
import InventoryIntegrationPanel from '../components/admin/InventoryIntegrationPanel';
import ProjectCategoriesPanel from '../components/admin/ProjectCategoriesPanel';
import SecondHandAndSalePanel from '../components/admin/SecondHandAndSalePanel';
import ComponentRequestsPanel from '../components/admin/ComponentRequestsPanel';
import { mergeLiveProduct } from '../services/liveCatalog';
import { categories, products } from '../data/products';
import { siteInfo } from '../data/siteInfo';
import { apiUrl } from '../lib/apiBase';
import {
  adminFetch,
  clearAdminSession,
  getAdminSession,
  setAdminSession,
} from '../lib/adminAuth';

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function splitLines(value) {
  return String(value || '')
    .split(/\r?\n|,/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function AdminPage() {
  const [mongoHealth, setMongoHealth] = useState({ checking: true, mongoConnected: false });
  const [adminSession, setAdminSessionState] = useState(() => getAdminSession());
  const [loginUsername, setLoginUsername] = useState('admin');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [activeTab, setActiveTab] = useState('overview');
  const adminRole = adminSession?.user?.role || 'Super Admin';
  const [bulkEnquiries, setBulkEnquiries] = useState([]);
  const [customComponents, setCustomComponents] = useState([]);
  const [liveProductsMap, setLiveProductsMap] = useState(() => new Map());
  const [imageEdits, setImageEdits] = useState({});
  const [customProjects, setCustomProjects] = useState([]);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);

  // Component form state
  const [compName, setCompName] = useState('');
  const [compSlug, setCompSlug] = useState('');
  const [compCategory, setCompCategory] = useState(categories[0]?.slug || 'sensors');
  const [compPrice, setCompPrice] = useState('');
  const [compInStock, setCompInStock] = useState(true);
  const [compImage, setCompImage] = useState('');
  const [compDescription, setCompDescription] = useState('');

  // Project form state
  const [projTitle, setProjTitle] = useState('');
  const [projSlug, setProjSlug] = useState('');
  const [projCategory, setProjCategory] = useState('');
  const [projPrice, setProjPrice] = useState('');
  const [projAvailability, setProjAvailability] = useState('Available on order');
  const [projImage, setProjImage] = useState('');
  const [projDescription, setProjDescription] = useState('');
  const [projObjectives, setProjObjectives] = useState('');
  const [projFeatures, setProjFeatures] = useState('');
  const [projApplications, setProjApplications] = useState('');
  const [projComponents, setProjComponents] = useState('');
  const [projDeliverables, setProjDeliverables] = useState('');

  const inStockCount = useMemo(() => products.filter((p) => p.isInStock).length, []);
  const outOfStockCount = products.length - inStockCount;

  const filteredBaseCatalog = useMemo(() => {
    const mapBySlug = new Map();
    for (const p of products) mapBySlug.set(p.slug, p);
    for (const [slug, lp] of liveProductsMap.entries()) {
      if (!mapBySlug.has(slug) && lp.publishStatus !== 'pending_review') {
        mapBySlug.set(slug, lp);
      }
    }
    const allItems = Array.from(mapBySlug.values()).map((p) =>
      mergeLiveProduct(p, liveProductsMap)
    );
    const q = catalogSearch.trim().toLowerCase();
    return (!q
      ? allItems
      : allItems.filter(
          (p) =>
            String(p.name || '').toLowerCase().includes(q) ||
            String(p.slug || '').toLowerCase().includes(q) ||
            String(p.externalCode || '').toLowerCase().includes(q)
        )
    ).slice(0, 60);
  }, [catalogSearch, liveProductsMap]);

  async function refreshMongoData() {
    try {
      const hasToken = Boolean(getAdminSession()?.token);
      const [hRes, pRes, prRes, eRes] = await Promise.all([
        fetch(apiUrl('/api/health')),
        fetch(apiUrl('/api/products')),
        fetch(apiUrl('/api/projects')),
        hasToken ? adminFetch('/api/bulk-enquiries') : Promise.resolve(null),
      ]);
      const h = hRes.ok ? await hRes.json() : null;
      if (h && typeof h.mongoConnected === 'boolean') {
        setMongoHealth({ checking: false, ...h });
      } else {
        setMongoHealth({ checking: false, mongoConnected: false });
      }
      if (pRes.ok) {
        const pd = await pRes.json();
        if (Array.isArray(pd.products)) {
          setCustomComponents(pd.products.filter((item) => item.source === 'admin'));
          const map = new Map();
          for (const item of pd.products) {
            if (item?.slug) map.set(item.slug, item);
          }
          setLiveProductsMap(map);
        }
      }
      if (prRes.ok) {
        const prd = await prRes.json();
        if (Array.isArray(prd.projects)) setCustomProjects(prd.projects);
      }
      if (eRes && eRes.ok) {
        const ed = await eRes.json();
        if (Array.isArray(ed.enquiries)) setBulkEnquiries(ed.enquiries);
      } else if (eRes && eRes.status === 401) {
        setAdminSessionState(null);
      }
    } catch {
      setMongoHealth({ checking: false, mongoConnected: false });
    }
  }

  useEffect(() => {
    const existing = getAdminSession();
    if (existing?.token) {
      adminFetch('/api/admin/me')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.ok && data.user) {
            setAdminSession(existing.token, data.user);
            setAdminSessionState({ token: existing.token, user: data.user });
          } else {
            clearAdminSession();
            setAdminSessionState(null);
          }
        })
        .catch(() => {});
    }
    refreshMongoData();
  }, []);

  async function handleAdminLogin(e) {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError('');
    try {
      const res = await fetch(apiUrl('/api/admin/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: loginUsername.trim() || 'admin',
          password: loginPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token) {
        throw new Error(data.error || 'Invalid admin credentials.');
      }
      setAdminSession(data.token, data.user);
      setAdminSessionState({ token: data.token, user: data.user });
      setLoginPassword('');
      await refreshMongoData();
    } catch (err) {
      setLoginError(err.message || 'Sign-in failed.');
    } finally {
      setLoginBusy(false);
    }
  }

  function handleAdminLogout() {
    clearAdminSession();
    setAdminSessionState(null);
    setBulkEnquiries([]);
  }

  const isLiveMongo = Boolean(mongoHealth?.mongoConnected);
  const dashboardOpen = Boolean(adminSession?.token);

  async function handleAddComponent(e) {
    e.preventDefault();
    setStatusMsg('');
    setSubmitError('');
    const name = compName.trim();
    const slug = slugify(compSlug || name);
    const numericPrice = compPrice === '' ? null : Number(compPrice);
    if (!name || !slug) {
      setSubmitError('Component name and valid slug are required.');
      return;
    }
    if (numericPrice !== null && (!Number.isFinite(numericPrice) || numericPrice < 0)) {
      setSubmitError('Enter a valid non-negative price in INR.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        id: slug,
        name,
        slug,
        price: numericPrice,
        formattedPrice:
          numericPrice !== null
            ? `₹${numericPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
            : null,
        isInStock: compInStock,
        inventoryStatus: compInStock ? 'in_stock' : 'out_of_stock',
        categories: compCategory ? [compCategory] : [],
        image: compImage.trim() || null,
        description: compDescription.trim() || null,
      };
      if (!isLiveMongo) {
        setCustomComponents((prev) => [payload, ...prev]);
        setCompName('');
        setCompSlug('');
        setCompPrice('');
        setCompImage('');
        setCompDescription('');
        setStatusMsg(`Added "${name}" to local preview (MongoDB API not connected on this host).`);
        return;
      }
      const res = await adminFetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to save component to MongoDB.');
      setCompName('');
      setCompSlug('');
      setCompPrice('');
      setCompImage('');
      setCompDescription('');
      setStatusMsg(`Saved component "${name}" to MongoDB.`);
      await refreshMongoData();
    } catch (err) {
      setSubmitError(err?.message || 'Failed to save component.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddProject(e) {
    e.preventDefault();
    setStatusMsg('');
    setSubmitError('');
    const title = projTitle.trim();
    const slug = slugify(projSlug || title);
    const numericPrice = projPrice === '' ? null : Number(projPrice);
    if (!title || !slug || slug === 'custom') {
      setSubmitError('Project title and valid slug (not "custom") are required.');
      return;
    }
    if (numericPrice !== null && (!Number.isFinite(numericPrice) || numericPrice < 0)) {
      setSubmitError('Enter a valid non-negative price in INR.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        id: slug,
        slug,
        title,
        category: projCategory.trim() || null,
        description: projDescription.trim() || null,
        priceINR: numericPrice,
        availability: projAvailability.trim() || null,
        images: projImage.trim() ? [projImage.trim()] : [],
        objectives: splitLines(projObjectives),
        features: splitLines(projFeatures),
        applications: splitLines(projApplications),
        components: splitLines(projComponents),
        deliverables: splitLines(projDeliverables),
      };
      if (!isLiveMongo) {
        setCustomProjects((prev) => [payload, ...prev]);
        setProjTitle('');
        setProjSlug('');
        setProjCategory('');
        setProjPrice('');
        setProjImage('');
        setProjDescription('');
        setProjObjectives('');
        setProjFeatures('');
        setProjApplications('');
        setProjComponents('');
        setProjDeliverables('');
        setStatusMsg(`Added "${title}" to local preview (MongoDB API not connected on this host).`);
        return;
      }
      const res = await adminFetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to save project to MongoDB.');
      setProjTitle('');
      setProjSlug('');
      setProjCategory('');
      setProjPrice('');
      setProjImage('');
      setProjDescription('');
      setProjObjectives('');
      setProjFeatures('');
      setProjApplications('');
      setProjComponents('');
      setProjDeliverables('');
      setStatusMsg(`Saved project "${title}" to MongoDB.`);
      await refreshMongoData();
    } catch (err) {
      setSubmitError(err?.message || 'Failed to save project.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveProductImage(slug) {
    const image = (imageEdits[slug] || '').trim();
    if (!image) {
      setStatusMsg('Enter a valid image URL first.');
      return;
    }
    try {
      const res = await adminFetch(`/api/products/${encodeURIComponent(slug)}/image`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update image.');
      setStatusMsg(`Updated image for ${slug}.`);
      await refreshMongoData();
    } catch (err) {
      setStatusMsg(err.message);
    }
  }

  async function handleDelete(type, slug) {
    setStatusMsg('');
    setSubmitError('');
    if (!isLiveMongo) {
      if (type === 'products') setCustomComponents((prev) => prev.filter((i) => i.slug !== slug));
      else setCustomProjects((prev) => prev.filter((i) => i.slug !== slug));
      setStatusMsg('Removed from local preview.');
      return;
    }
    try {
      const res = await adminFetch(`/api/${type}/${encodeURIComponent(slug)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Delete failed.');
      setStatusMsg('Removed from MongoDB.');
      await refreshMongoData();
    } catch (err) {
      setSubmitError(err?.message || 'Failed to delete item.');
    }
  }

  return (
    <div className="min-h-[75vh] bg-surface py-10 sm:py-14">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-electric-700">
              Admin Dashboard
            </span>
            <h1 className="mt-1 font-display text-3xl font-bold text-navy-900">
              Catalog &amp; Project Manager
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                isLiveMongo
                  ? 'bg-teal-50 text-teal-800 ring-1 ring-teal-600/20'
                  : 'bg-amber-50 text-amber-900 ring-1 ring-amber-300'
              }`}
            >
              <Database className="h-3.5 w-3.5" aria-hidden="true" />
              {mongoHealth.checking
                ? 'Checking MongoDB…'
                : isLiveMongo
                  ? `MongoDB Connected (${mongoHealth.dbName})`
                  : 'Static Preview (MongoDB API offline)'}
            </span>
            {adminSession?.user && (
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-navy-900 px-3 py-1 text-xs font-semibold text-white">
                  {adminSession.user.username} &middot; {adminSession.user.role}
                </span>
                <button
                  type="button"
                  onClick={handleAdminLogout}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-50"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign Out
                </button>
              </div>
            )}
          </div>
        </div>

        {!mongoHealth.checking && !isLiveMongo && (
          <div
            className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950"
            role="status"
          >
            <Database className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <p className="font-semibold">MongoDB API server is not reachable from this host</p>
              <p className="mt-1 text-amber-900">
                Your MongoDB Atlas cluster (<code className="rounded bg-amber-100 px-1 py-0.5 text-xs">hashan_projects</code>) is configured in{' '}
                <code className="rounded bg-amber-100 px-1 py-0.5 text-xs">.env.local</code> for local{' '}
                <code className="rounded bg-amber-100 px-1 py-0.5 text-xs">npm run dev</code> /{' '}
                <code className="rounded bg-amber-100 px-1 py-0.5 text-xs">node server/start.mjs</code>. To connect the live Cloudflare Pages site to MongoDB, deploy{' '}
                <code className="rounded bg-amber-100 px-1 py-0.5 text-xs">server/start.mjs</code> to a Node host and set{' '}
                <code className="rounded bg-amber-100 px-1 py-0.5 text-xs">VITE_API_BASE_URL</code>.
              </p>
            </div>
          </div>
        )}

        {!dashboardOpen ? (
          <form
            onSubmit={handleAdminLogin}
            className="mt-8 max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
          >
            <h2 className="font-display text-lg font-bold text-navy-900">Admin Sign In</h2>
            <p className="text-sm text-slate-600">
              Sign in with your administrator credentials to manage products, inventory sync,
              enquiries, and pricing.
            </p>
            <div>
              <label htmlFor="admin-username" className="block text-xs font-semibold text-slate-700">
                Username
              </label>
              <input
                id="admin-username"
                type="text"
                required
                autoComplete="username"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-navy-900 focus:border-electric-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="admin-password" className="block text-xs font-semibold text-slate-700">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-navy-900 focus:border-electric-600 focus:outline-none"
              />
            </div>
            {loginError && (
              <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {loginError}
              </p>
            )}
            <button
              type="submit"
              disabled={loginBusy}
              className="w-full rounded-xl bg-electric-600 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-electric-700 disabled:opacity-50"
            >
              {loginBusy ? 'Signing in…' : 'Sign In to Admin Dashboard'}
            </button>
          </form>
        ) : (
          <div className="mt-8 space-y-6">
            {/* KPI Summary Cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Catalog Components
                </p>
                <p className="mt-2 font-display text-2xl font-bold text-navy-900">
                  {products.length + customComponents.length}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {products.length} base + {customComponents.length} admin-added
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Stock Snapshot
                </p>
                <p className="mt-2 font-display text-2xl font-bold text-teal-700">
                  {inStockCount} In Stock
                </p>
                <p className="mt-1 text-xs text-slate-600">{outOfStockCount} out of stock</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Ready-Made Projects
                </p>
                <p className="mt-2 font-display text-2xl font-bold text-navy-900">
                  {customProjects.length}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {isLiveMongo ? 'Stored in MongoDB' : 'Local preview only'}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Departments
                </p>
                <p className="mt-2 font-display text-2xl font-bold text-navy-900">
                  {categories.length}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Snapshot {siteInfo.catalogSnapshotDate}
                </p>
              </div>
            </div>

            {/* Dashboard Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'overview', label: 'Overview', icon: BarChart3 },
                  { id: 'components', label: 'Components', icon: Cpu },
                  { id: 'shop-by-project', label: 'Shop by Project', icon: FolderKanban },
                  { id: 'second-hand-sale', label: 'Second-Hand & Sale', icon: Layers },
                  { id: 'requests', label: 'Component Requests', icon: AlertCircle },
                  { id: 'inventory', label: 'Inventory Sync', icon: RefreshCw },
                  { id: 'projects', label: 'Ready-Made Projects', icon: Boxes },
                  { id: 'enquiries', label: 'Bulk Enquiries', icon: Layers },
                  { id: 'settings', label: 'Integrations & Roles', icon: Settings },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                        active
                          ? 'bg-navy-900 text-white'
                          : 'border border-slate-200 bg-white text-slate-700 hover:border-electric-600'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                Verified Role:
                <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy-900">
                  {adminRole}
                </span>
              </div>
            </div>

            {statusMsg && (
              <div
                className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-3.5 text-sm text-teal-900"
                role="status"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                <span>{statusMsg}</span>
              </div>
            )}

            {submitError && (
              <div
                className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900"
                role="alert"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            )}

            {activeTab === 'overview' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
                  <div className="flex items-center gap-2 text-navy-900">
                    <Layers className="h-5 w-5 text-electric-600" aria-hidden="true" />
                    <h2 className="font-display text-lg font-bold">Category Breakdown</h2>
                  </div>
                  <ul className="mt-4 space-y-3">
                    {categories.map((cat) => {
                      const pct = Math.round((cat.count / products.length) * 100);
                      return (
                        <li key={cat.slug}>
                          <div className="flex justify-between text-xs font-medium text-slate-700">
                            <span>{cat.name}</span>
                            <span className="font-semibold text-navy-900">{cat.count}</span>
                          </div>
                          <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-electric-600"
                              style={{ width: `${Math.max(pct, cat.count ? 4 : 0)}%` }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
                  <h2 className="font-display text-lg font-bold text-navy-900">Quick Actions</h2>
                  <div className="grid gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab('components')}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-surface px-4 py-3 text-left text-sm font-semibold text-navy-900 hover:border-electric-600"
                    >
                      <span>+ Add New Component</span>
                      <Cpu className="h-4 w-4 text-electric-600" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('projects')}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-surface px-4 py-3 text-left text-sm font-semibold text-navy-900 hover:border-electric-600"
                    >
                      <span>+ Add Ready-Made Project</span>
                      <Boxes className="h-4 w-4 text-teal-600" aria-hidden="true" />
                    </button>
                    <Link
                      to="/products"
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm font-semibold text-navy-900 hover:border-electric-600"
                    >
                      <span>View Live Storefront</span>
                      <ExternalLink className="h-4 w-4 text-slate-500" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'components' && (
              <div className="space-y-8">
                <div className="grid gap-8 lg:grid-cols-12">
                  <form
                    onSubmit={handleAddComponent}
                    className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7"
                  >
                    <h2 className="font-display text-lg font-bold text-navy-900">New Component</h2>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="block text-sm font-medium text-navy-900">
                        Component Name *
                        <input
                          required
                          value={compName}
                          onChange={(e) => setCompName(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="block text-sm font-medium text-navy-900">
                        URL Slug (optional)
                        <input
                          value={compSlug}
                          onChange={(e) => setCompSlug(e.target.value)}
                          placeholder={slugify(compName) || 'auto-generated'}
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                        />
                      </label>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="block text-sm font-medium text-navy-900">
                        Category
                        <select
                          value={compCategory}
                          onChange={(e) => setCompCategory(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                        >
                          {categories.map((c) => (
                            <option key={c.slug} value={c.slug}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block text-sm font-medium text-navy-900">
                        Price (INR)
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={compPrice}
                          onChange={(e) => setCompPrice(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                        />
                      </label>
                    </div>
                    <label className="block text-sm font-medium text-navy-900">
                      Image URL (optional)
                      <input
                        type="url"
                        value={compImage}
                        onChange={(e) => setCompImage(e.target.value)}
                        placeholder="https://..."
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block text-sm font-medium text-navy-900">
                      Description (optional)
                      <textarea
                        rows={3}
                        value={compDescription}
                        onChange={(e) => setCompDescription(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="flex items-center gap-2 text-sm font-medium text-navy-900">
                      <input
                        type="checkbox"
                        checked={compInStock}
                        onChange={(e) => setCompInStock(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-electric-600"
                      />
                      In Stock
                    </label>
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-2 rounded-xl bg-electric-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-electric-700 disabled:opacity-60"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      {saving ? 'Saving…' : 'Save Component'}
                    </button>
                  </form>

                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
                    <h2 className="font-display text-lg font-bold text-navy-900">
                      Added Components ({customComponents.length})
                    </h2>
                    {customComponents.length === 0 ? (
                      <p className="mt-3 text-sm text-slate-600">
                        No admin-added components yet.
                      </p>
                    ) : (
                      <ul className="mt-4 divide-y divide-slate-100">
                        {customComponents.map((item) => (
                          <li
                            key={item.slug}
                            className="flex items-center justify-between gap-2 py-2.5 text-sm"
                          >
                            <div>
                              <p className="font-semibold text-navy-900">{item.name}</p>
                              <p className="text-xs text-slate-500">
                                {item.formattedPrice || 'Price on enquiry'} &middot;{' '}
                                {item.isInStock
                                  ? typeof item.stockQty === 'number'
                                    ? `In Stock · ${item.stockQty} left`
                                    : 'In Stock'
                                  : typeof item.stockQty === 'number'
                                  ? 'Out of Stock · 0 left'
                                  : 'Out of Stock'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDelete('products', item.slug)}
                              aria-label={`Delete ${item.name}`}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Static Base Catalog Inspector */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-display text-lg font-bold text-navy-900">
                      Existing Catalog ({products.length} items)
                    </h2>
                    <div className="relative w-full sm:w-64">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={catalogSearch}
                        onChange={(e) => setCatalogSearch(e.target.value)}
                        placeholder="Filter catalog..."
                        aria-label="Filter existing catalog"
                        className="w-full rounded-xl border border-slate-200 bg-surface py-2 pl-9 pr-3 text-sm"
                      />
                    </div>
                  </div>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="py-2 pr-4">Name</th>
                          <th className="py-2 pr-4">Price</th>
                          <th className="py-2 pr-4">Stock</th>
                          <th className="py-2 pr-4">Image URL</th>
                          <th className="py-2">Slug</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredBaseCatalog.map((item) => (
                          <tr key={item.slug}>
                            <td className="py-2.5 pr-4 font-medium text-navy-900">{item.name}</td>
                            <td className="py-2.5 pr-4 tabular-nums">{item.formattedPrice}</td>
                            <td className="py-2.5 pr-4">
                              <span
                                className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                                  item.isInStock
                                    ? 'bg-teal-50 text-teal-800'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {item.isInStock
                                  ? typeof item.stockQty === 'number'
                                    ? `In Stock · ${item.stockQty} left`
                                    : 'In Stock'
                                  : typeof item.stockQty === 'number'
                                  ? 'Out of Stock · 0 left'
                                  : 'Out of Stock'}
                              </span>
                            </td>
                            <td className="py-2.5 pr-4">
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="url"
                                  value={imageEdits[item.slug] ?? item.image ?? ''}
                                  onChange={(e) =>
                                    setImageEdits((prev) => ({
                                      ...prev,
                                      [item.slug]: e.target.value,
                                    }))
                                  }
                                  placeholder="https://… image URL"
                                  aria-label={`Image URL for ${item.name}`}
                                  className="w-40 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveProductImage(item.slug)}
                                  className="rounded-lg bg-navy-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-navy-800"
                                >
                                  Save
                                </button>
                              </div>
                            </td>
                            <td className="py-2.5 text-xs text-slate-500">{item.slug}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'projects' && (
              <div className="grid gap-8 lg:grid-cols-12">
                <form
                  onSubmit={handleAddProject}
                  className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7"
                >
                  <h2 className="font-display text-lg font-bold text-navy-900">
                    New Ready-Made Project
                  </h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm font-medium text-navy-900">
                      Project Title *
                      <input
                        required
                        value={projTitle}
                        onChange={(e) => setProjTitle(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block text-sm font-medium text-navy-900">
                      URL Slug (optional)
                      <input
                        value={projSlug}
                        onChange={(e) => setProjSlug(e.target.value)}
                        placeholder={slugify(projTitle) || 'auto-generated'}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                      />
                    </label>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <label className="block text-sm font-medium text-navy-900">
                      Category
                      <input
                        value={projCategory}
                        onChange={(e) => setProjCategory(e.target.value)}
                        placeholder="IoT / Robotics"
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block text-sm font-medium text-navy-900">
                      Price (INR)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={projPrice}
                        onChange={(e) => setProjPrice(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block text-sm font-medium text-navy-900">
                      Availability
                      <input
                        value={projAvailability}
                        onChange={(e) => setProjAvailability(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                      />
                    </label>
                  </div>
                  <label className="block text-sm font-medium text-navy-900">
                    Image Path or URL (optional)
                    <input
                      value={projImage}
                      onChange={(e) => setProjImage(e.target.value)}
                      placeholder="/catalog/... or https://..."
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block text-sm font-medium text-navy-900">
                    Description
                    <textarea
                      rows={3}
                      value={projDescription}
                      onChange={(e) => setProjDescription(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                    />
                  </label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm font-medium text-navy-900">
                      Objectives (comma or new line)
                      <textarea
                        rows={2}
                        value={projObjectives}
                        onChange={(e) => setProjObjectives(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block text-sm font-medium text-navy-900">
                      Features (comma or new line)
                      <textarea
                        rows={2}
                        value={projFeatures}
                        onChange={(e) => setProjFeatures(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block text-sm font-medium text-navy-900">
                      Applications (comma or new line)
                      <textarea
                        rows={2}
                        value={projApplications}
                        onChange={(e) => setProjApplications(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block text-sm font-medium text-navy-900">
                      Included Components
                      <textarea
                        rows={2}
                        value={projComponents}
                        onChange={(e) => setProjComponents(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                      />
                    </label>
                  </div>
                  <label className="block text-sm font-medium text-navy-900">
                    Deliverables (comma or new line)
                    <textarea
                      rows={2}
                      value={projDeliverables}
                      onChange={(e) => setProjDeliverables(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-xl bg-electric-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-electric-700 disabled:opacity-60"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    {saving ? 'Saving…' : 'Save Project'}
                  </button>
                </form>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
                  <h2 className="font-display text-lg font-bold text-navy-900">
                    Added Projects ({customProjects.length})
                  </h2>
                  {customProjects.length === 0 ? (
                    <p className="mt-3 text-sm text-slate-600">No projects added via Admin yet.</p>
                  ) : (
                    <ul className="mt-4 divide-y divide-slate-100">
                      {customProjects.map((item) => (
                        <li
                          key={item.slug}
                          className="flex items-center justify-between gap-2 py-2.5 text-sm"
                        >
                          <div>
                            <p className="font-semibold text-navy-900">{item.title}</p>
                            <p className="text-xs text-slate-500">
                              {item.category || 'Project'} &middot;{' '}
                              {item.priceINR != null ? `₹${item.priceINR}` : 'Price on enquiry'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDelete('projects', item.slug)}
                            aria-label={`Delete ${item.title}`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'enquiries' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-navy-900">
                      Bulk Enquiries &amp; Quotations ({bulkEnquiries.length})
                    </h2>
                    <p className="text-xs text-slate-600">
                      Backed by MongoDB (<code>/api/bulk-enquiries</code>) when{' '}
                      <code>MONGODB_URI</code> is configured.
                    </p>
                  </div>
                  <Link
                    to="/bulk-enquiry"
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-navy-900 hover:border-electric-600"
                  >
                    Open Customer Bulk Form
                  </Link>
                </div>

                {bulkEnquiries.length === 0 ? (
                  <p className="mt-5 text-sm text-slate-600">
                    No bulk enquiries recorded in MongoDB yet.
                  </p>
                ) : (
                  <ul className="mt-5 divide-y divide-slate-100">
                    {bulkEnquiries.map((enq) => (
                      <li key={enq.id} className="py-4 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-navy-900">
                              {enq.customerName} {enq.company ? `(${enq.company})` : ''}
                            </p>
                            <p className="text-xs text-slate-600">
                              {enq.contact} &middot; {enq.location} &middot; {enq.items?.length || 0}{' '}
                              item(s)
                            </p>
                          </div>
                          <span className="rounded-full bg-electric-50 px-3 py-1 text-xs font-semibold text-electric-700">
                            {enq.status}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {activeTab === 'shop-by-project' && (
              <ProjectCategoriesPanel isLiveMongo={isLiveMongo} />
            )}

            {activeTab === 'second-hand-sale' && (
              <SecondHandAndSalePanel isLiveMongo={isLiveMongo} />
            )}

            {activeTab === 'requests' && (
              <ComponentRequestsPanel adminRole={adminRole} />
            )}

            {activeTab === 'inventory' && <InventoryIntegrationPanel isLiveMongo={isLiveMongo} />}

            {activeTab === 'settings' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <h2 className="font-display text-lg font-bold text-navy-900">
                  Integrations &amp; Role Matrix ({adminRole})
                </h2>
                <ul className="mt-4 divide-y divide-slate-100 text-sm">
                  <li className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <p className="font-semibold text-navy-900">MongoDB Database</p>
                      <p className="text-xs text-slate-600">
                        Cluster: cluster0.eavlc4t.mongodb.net &middot; DB: hashan_projects
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        isLiveMongo
                          ? 'bg-teal-50 text-teal-800'
                          : 'bg-amber-50 text-amber-900'
                      }`}
                    >
                      {isLiveMongo ? 'Connected' : 'API server offline'}
                    </span>
                  </li>
                  <li className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <p className="font-semibold text-navy-900">Payment Gateway</p>
                      <p className="text-xs text-slate-600">
                        Razorpay / Cashfree server-side order verification
                      </p>
                    </div>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                      Not connected
                    </span>
                  </li>
                  <li className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <p className="font-semibold text-navy-900">AI Component Suggestions</p>
                      <p className="text-xs text-slate-600">
                        Server-only AI_ENDPOINT, AI_API_KEY, AI_MODEL for /api/suggestions
                      </p>
                    </div>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                      Optional / server-configured
                    </span>
                  </li>
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
