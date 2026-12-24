import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import {
  AlertCircle,
  Boxes,
  CheckCircle2,
  Cpu,
  Lock,
  LogOut,
  Plus,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { getFirebaseAuth, isFirebaseConfigured } from '../lib/firebase';
import { categories } from '../data/products';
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

  const [activeTab, setActiveTab] = useState('components');
  const [customComponents, setCustomComponents] = useState([]);
  const [customProjects, setCustomProjects] = useState([]);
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
    <div className="min-h-[75vh] bg-surface py-12 sm:py-16">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-electric-700">
              Admin Portal
            </span>
            <h1 className="mt-1 font-display text-3xl font-bold text-navy-900">
              Catalog &amp; Project Manager
            </h1>
          </div>

          {isSignedIn && (
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-slate-600">
                {user ? user.email : 'Local Preview Mode'}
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
                Add your Firebase Web App credentials (<code className="rounded bg-amber-100 px-1 py-0.5 text-xs">VITE_FIREBASE_*</code>) to{' '}
                <code className="rounded bg-amber-100 px-1 py-0.5 text-xs">.env.local</code>, enable
                Email/Password Authentication in Firebase Console, and deploy{' '}
                <code className="rounded bg-amber-100 px-1 py-0.5 text-xs">firestore.rules</code>{' '}
                before signing in to add components and projects.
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
                {isFirebaseConfigured ? 'Sign In to Admin Portal' : 'Configure Firebase First'}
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
          /* Authenticated Admin Dashboard */
          <div className="mt-8">
            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-4">
              <button
                type="button"
                onClick={() => setActiveTab('components')}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                  activeTab === 'components'
                    ? 'bg-navy-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:border-electric-600'
                }`}
              >
                <Cpu className="h-4 w-4" aria-hidden="true" />
                Add Component
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('projects')}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                  activeTab === 'projects'
                    ? 'bg-navy-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:border-electric-600'
                }`}
              >
                <Boxes className="h-4 w-4" aria-hidden="true" />
                Add Ready-Made Project
              </button>
            </div>

            {statusMsg && (
              <div
                className="mt-4 flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-3.5 text-sm text-teal-900"
                role="status"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                <span>{statusMsg}</span>
              </div>
            )}

            {submitError && (
              <div
                className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900"
                role="alert"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            )}

            {activeTab === 'components' ? (
              <div className="mt-6 grid gap-8 lg:grid-cols-12">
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
                    Firestore Components ({customComponents.length})
                  </h2>
                  {customComponents.length === 0 ? (
                    <p className="mt-3 text-sm text-slate-600">No components added via Admin yet.</p>
                  ) : (
                    <ul className="mt-4 divide-y divide-slate-100">
                      {customComponents.map((item) => (
                        <li key={item.firestoreId} className="flex items-center justify-between gap-2 py-2.5 text-sm">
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
            ) : (
              <div className="mt-6 grid gap-8 lg:grid-cols-12">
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
                    Firestore Projects ({customProjects.length})
                  </h2>
                  {customProjects.length === 0 ? (
                    <p className="mt-3 text-sm text-slate-600">No projects added via Admin yet.</p>
                  ) : (
                    <ul className="mt-4 divide-y divide-slate-100">
                      {customProjects.map((item) => (
                        <li key={item.firestoreId} className="flex items-center justify-between gap-2 py-2.5 text-sm">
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
          </div>
        )}
      </div>
    </div>
  );
}
