import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import {
  AlertCircle,
  BarChart3,
  Boxes,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Layers,
  Lock,
  LogOut,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { getFirebaseAuth, isFirebaseConfigured } from '../lib/firebase';
import { categories, products } from '../data/products';
import { siteInfo } from '../data/siteInfo';
import {
  addFirestoreComponent,
  addFirestoreProject,
  deleteFirestoreItem,
  fetchFirestoreCollection,
} from '../services/firebaseCatalog';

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
  const [user, setUser] = useState(null);
  const [demoMode, setDemoMode] = useState(false);
  const [authLoading, setAuthLoading] = useState(isFirebaseConfigured);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState('overview');
  const [adminRole, setAdminRole] = useState('Super Admin');
  const [bulkEnquiries, setBulkEnquiries] = useState([]);
  const [mongoHealth, setMongoHealth] = useState(null);
  const [customComponents, setCustomComponents] = useState([]);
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
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return products.slice(0, 20);
    return products
      .filter((p) => p.name.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q))
      .slice(0, 30);
  }, [catalogSearch]);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const auth = getFirebaseAuth();
    if (!auth) {
      setAuthLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  async function refreshLists() {
    if (!isFirebaseConfigured || !user) return;
    try {
      const [comps, projs] = await Promise.all([
        fetchFirestoreCollection('components'),
        fetchFirestoreCollection('projects'),
      ]);
      setCustomComponents(comps);
      setCustomProjects(projs);
    } catch (err) {
      setSubmitError(err?.message || 'Could not load Firestore items. Check Firestore rules.');
    }
  }

  useEffect(() => {
    if (user) refreshLists();
  }, [user]);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setMongoHealth(d))
      .catch(() => setMongoHealth(null));
    fetch('/api/bulk-enquiries')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.enquiries) setBulkEnquiries(d.enquiries);
      })
      .catch(() => {});
  }, []);

  async function handleLogin(e) {
    e.preventDefault();
    setAuthError('');
    if (!isFirebaseConfigured) {
      setAuthError('Firebase is not configured yet.');
      return;
    }
    const auth = getFirebaseAuth();
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setPassword('');
    } catch (err) {
      setAuthError(err?.message || 'Sign-in failed. Check your email and password.');
    }
  }

  async function handleLogout() {
    if (demoMode) {
      setDemoMode(false);
      setStatusMsg('');
      setSubmitError('');
      return;
    }
    const auth = getFirebaseAuth();
    if (auth) await signOut(auth);
  }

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
        specs: null,
      };
      if (demoMode && !isFirebaseConfigured) {
        setCustomComponents((prev) => [{ firestoreId: `demo-${Date.now()}`, ...payload }, ...prev]);
        setCompName('');
        setCompSlug('');
        setCompPrice('');
        setCompImage('');
        setCompDescription('');
        setStatusMsg(`Added component "${name}" to local preview (not saved to Firestore).`);
        return;
      }
      await addFirestoreComponent(payload);
      setCompName('');
      setCompSlug('');
      setCompPrice('');
      setCompImage('');
      setCompDescription('');
      setStatusMsg(`Added component "${name}" to Firestore.`);
      await refreshLists();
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
      if (demoMode && !isFirebaseConfigured) {
        setCustomProjects((prev) => [{ firestoreId: `demo-${Date.now()}`, ...payload }, ...prev]);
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
        setStatusMsg(`Added project "${title}" to local preview (not saved to Firestore).`);
        return;
      }
      await addFirestoreProject(payload);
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
      setStatusMsg(`Added project "${title}" to Firestore.`);
      await refreshLists();
    } catch (err) {
      setSubmitError(err?.message || 'Failed to save project.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(colName, firestoreId) {
    setStatusMsg('');
    setSubmitError('');
    if (demoMode && !isFirebaseConfigured) {
      if (colName === 'components') {
        setCustomComponents((prev) => prev.filter((item) => item.firestoreId !== firestoreId));
      } else {
        setCustomProjects((prev) => prev.filter((item) => item.firestoreId !== firestoreId));
      }
      setStatusMsg('Removed from local preview.');
      return;
    }
    try {
      await deleteFirestoreItem(colName, firestoreId);
      setStatusMsg('Item removed.');
      await refreshLists();
    } catch (err) {
      setSubmitError(err?.message || 'Failed to delete item.');
    }
  }

  const isSignedIn = Boolean(user) || (demoMode && !isFirebaseConfigured);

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

          {isSignedIn && (
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  user
                    ? 'bg-teal-50 text-teal-800 ring-1 ring-teal-600/20'
                    : 'bg-amber-50 text-amber-900 ring-1 ring-amber-300'
                }`}
              >
                {user ? `Signed in: ${user.email}` : 'Local Preview Mode'}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                {user ? 'Sign out' : 'Exit preview'}
              </button>
            </div>
          )}
        </div>

        {!isFirebaseConfigured && (
          <div
            className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950"
            role="status"
          >
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <p className="font-semibold">Firebase is not configured yet</p>
              <p className="mt-1 text-amber-900">
                Add your Firebase Web App credentials (
                <code className="rounded bg-amber-100 px-1 py-0.5 text-xs">VITE_FIREBASE_*</code>) to{' '}
                <code className="rounded bg-amber-100 px-1 py-0.5 text-xs">.env.local</code>, enable
                Email/Password Authentication in Firebase Console, and deploy{' '}
                <code className="rounded bg-amber-100 px-1 py-0.5 text-xs">firestore.rules</code>{' '}
                to persist changes to Firestore.
              </p>
            </div>
          </div>
        )}

        {authLoading ? (
          <p className="mt-8 text-sm text-slate-600" role="status">
            Checking authentication…
          </p>
        ) : !isSignedIn ? (
          /* Admin Sign-In Form */
          <div className="mt-8 max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
            <div className="flex items-center gap-2.5 text-navy-900">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-electric-50 text-electric-700">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-lg font-bold">Admin Sign In</h2>
                <p className="text-xs text-slate-600">Authenticated via Firebase Auth</p>
              </div>
            </div>

            {authError && (
              <div
                className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900"
                role="alert"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="mt-5 space-y-4">
              <div>
                <label htmlFor="admin-email" className="block text-sm font-medium text-navy-900">
                  Admin Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="email"
                  disabled={!isFirebaseConfigured}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="hashanprojects@gmail.com"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm text-slate-900 disabled:cursor-not-allowed disabled:opacity-60 focus:border-electric-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="admin-password" className="block text-sm font-medium text-navy-900">
                  Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  disabled={!isFirebaseConfigured}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-3.5 py-2.5 text-sm text-slate-900 disabled:cursor-not-allowed disabled:opacity-60 focus:border-electric-600 focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={!isFirebaseConfigured}
                className="w-full rounded-xl bg-electric-600 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-electric-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
              >
                {isFirebaseConfigured ? 'Sign In to Admin Dashboard' : 'Configure Firebase First'}
              </button>

              {!isFirebaseConfigured && (
                <button
                  type="button"
                  onClick={() => setDemoMode(true)}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 text-sm font-semibold text-navy-900 transition hover:border-electric-600 hover:bg-electric-50"
                >
                  Open Temporary Local Preview (UI Only)
                </button>
              )}
            </form>
          </div>
        ) : (
          /* Authenticated / Preview Admin Dashboard */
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
                  {products.length} static + {customComponents.length} added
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
                  {user ? 'Stored in Firestore' : 'Local preview only'}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Departments
                </p>
                <p className="mt-2 font-display text-2xl font-bold text-navy-900">
                  {categories.length}
                </p>
                <p className="mt-1 text-xs text-slate-600">Snapshot {siteInfo.catalogSnapshotDate}</p>
              </div>
            </div>

            {/* Dashboard Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'overview', label: 'Overview', icon: BarChart3 },
                  { id: 'components', label: 'Components', icon: Cpu },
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
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                Role View:
                <select
                  value={adminRole}
                  onChange={(e) => setAdminRole(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-navy-900"
                >
                  {[
                    'Super Admin',
                    'Inventory Manager',
                    'Order Manager',
                    'Content Manager',
                    'Enquiry Manager',
                  ].map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </label>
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
                        No components added via Admin yet.
                      </p>
                    ) : (
                      <ul className="mt-4 divide-y divide-slate-100">
                        {customComponents.map((item) => (
                          <li
                            key={item.firestoreId}
                            className="flex items-center justify-between gap-2 py-2.5 text-sm"
                          >
                            <div>
                              <p className="font-semibold text-navy-900">{item.name}</p>
                              <p className="text-xs text-slate-500">
                                {item.formattedPrice || 'Price on enquiry'} &middot;{' '}
                                {item.isInStock ? 'In Stock' : 'Out of Stock'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDelete('components', item.firestoreId)}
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
                                {item.isInStock ? 'In Stock' : 'Out of Stock'}
                              </span>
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
                          key={item.firestoreId}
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
                            onClick={() => handleDelete('projects', item.firestoreId)}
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
                        Configured via MONGODB_URI &amp; MONGODB_DB in .env.local
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        mongoHealth?.mongoConfigured
                          ? 'bg-teal-50 text-teal-800'
                          : 'bg-amber-50 text-amber-900'
                      }`}
                    >
                      {mongoHealth?.mongoConfigured ? 'Connected' : 'Awaiting MONGODB_URI'}
                    </span>
                  </li>
                  <li className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <p className="font-semibold text-navy-900">Firebase Auth &amp; Firestore</p>
                      <p className="text-xs text-slate-600">
                        Configured via VITE_FIREBASE_* keys in .env.local
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        isFirebaseConfigured
                          ? 'bg-teal-50 text-teal-800'
                          : 'bg-amber-50 text-amber-900'
                      }`}
                    >
                      {isFirebaseConfigured ? 'Configured' : 'Awaiting credentials'}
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
