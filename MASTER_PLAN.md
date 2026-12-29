# Hashan Projects — Master Upgrade Audit & Phased Implementation Plan

> **Backup Created:** Git branch `backup/pre-master-upgrade` and tag `v1.0-pre-master-upgrade` at commit `852bcfc`  
> **Live Production:** https://new-hashan-projects.pages.dev/ (untouched during Phase 1)

---

## Phase 1: Existing System Audit

### 1. Stack & Build Configuration
- **Frontend:** React 19 + Vite 6.2 + React Router 7.2 + Tailwind CSS v4 + `lucide-react`
- **Backend & Database:** Node HTTP server (`server/start.mjs`, `server/suggestions.mjs`, `server/provider.mjs`) + Vite middleware in `vite.config.js`. **MongoDB** (`MONGODB_URI` server-side only) will be used as the primary persistent database for products, orders, bulk enquiries, quotations, project templates, tutorials, admin users, and audit logs. (Existing `firebase` SDK in `src/lib/firebase.js` can remain optional for Auth/Storage or be replaced by MongoDB + JWT/session auth.)
- **Hosting:** Cloudflare Pages (`new-hashan-projects.pages.dev`) + GitHub (`HashanMedicare/new-hashan-projects`)

### 2. Catalog & Data Integrity Check
- **`src/data/catalog.json`:** **95** products, **95** unique `id`s, **95** unique `slug`s, **86** in stock, **9** out of stock, **7** categories (`sensors`, `power-supplies`, `3d-parts`, `micro-controller-boards`, `motors-drivers-pumps`, `electronic-modules-and-displays`, `electric-vehicle-parts`), **29** unassigned products (`categories: []`). All 95 product photos are stored locally in `public/catalog/*.webp`.
- **`src/data/projects.json`:** Currently `[]` (no client-verified ready-made projects published yet).

### 3. Existing Working Features (Must Preserve)
- **Catalog & Filters:** `/products`, `/products/:slug` (`useCatalog.js`, `src/services/catalog.js`) — search, category filter, stock filter, price slider + presets, 5 sort modes, URL state persistence.
- **Shopping Utilities:** `/cart`, `/wishlist`, `/compare` (`src/features/shop/`) — `localStorage`-backed cart/wishlist/comparison (up to 4 items), email quote draft generation.
- **Projects & Suggestions:** `/projects`, `/projects/:slug`, `/projects/custom` (`src/features/projects/`) — verified project catalog, validated custom project email draft, optional `/api/suggestions` AI endpoint.
- **Admin Dashboard:** `/admin` (`src/pages/AdminPage.jsx`) — Firebase Auth + Firestore CRUD for components & projects, plus temporary local UI preview when unconfigured.
- **Content Pages:** `/services`, `/programs`, `/blog`, `/portfolio`, `/events`, `/about`, `/contact`.
- **Automated Tests:** `tests/catalog.test.js`, `tests/projects.test.js`, `tests/browser.mjs`, `tests/projects-browser.mjs`, `tests/shop.mjs`.

---

## Phased Rollout Plan

| Phase | Scope | Key Deliverables | External Inputs / Dependencies |
| :--- | :--- | :--- | :--- |
| **Phase 1** | Audit & Backup | Git backup (`backup/pre-master-upgrade`), data integrity check, `MASTER_PLAN.md` | None (Complete) |
| **Phase 2** | Advanced E-Commerce | Recently viewed products, product recommendations, multi-image gallery + zoom UI, spec/datasheet/pinout slots, coupon/order/checkout UI & server-side MongoDB price/stock validation | `MONGODB_URI` + Payment Gateway keys (Razorpay/Cashfree) for live checkout |
| **Phase 3** | Brands & Bulk Enquiry | `/brands` & `/brands/:slug` (verified brand associations only), `/bulk-enquiry` (multi-product BOM builder, CSV upload, delivery details) | Verified list of brands carried by Hashan Projects |
| **Phase 4** | Manufacturing & Technical Services | Expanded `/services` with specs, imagery, custom request flow, and admin quotation workflow | Confirmation of actual services offered (PCB, 3D printing, custom dev, etc.) |
| **Phase 5** | Smart Project Builder | Dedicated `/project-builder` with step-by-step controller/sensor/motor/display selection, compatibility checks, rule-based BOM, live prices from `catalog.json`, PDF & CSV export | None (can build using verified 95-product catalog) |
| **Phase 6** | Tutorials & Knowledge Centre | `/tutorials` & `/tutorials/:slug` with categories, step-by-step guides, circuit diagrams, code blocks, linked catalog components, admin editor | Client-approved tutorial content (or starter guides clearly marked) |
| **Phase 7** | Admin Dashboard & RBAC | Role-based permissions (`Super Admin`, `Inventory Manager`, `Order Manager`, `Content Manager`, `Enquiry Manager`), quotation/order/tutorial/coupon/audit-log modules backed by MongoDB | `MONGODB_URI` + server-side Admin Auth (`JWT` / session secret) |
| **Phase 8** | Security, SEO & Performance | `sitemap.xml`, `robots.txt`, JSON-LD (`Product`, `BreadcrumbList`), canonical URLs, lazy loading, route code-splitting (`React.lazy`), rate limiting, full test pass | Optional Google Analytics / Search Console IDs |
| **Phase 9** | Staging & Production Release | Staging verification (`wrangler pages deploy` preview), production deploy (`main`), final delivery report | Final client sign-off |

---

## Gaps & Client Inputs Needed (Honesty & Data Integrity)
1. **MongoDB Connection (`MONGODB_URI` & `MONGODB_DB`)** in `.env.local` (server-side only) for persistent collections (`products`, `categories`, `brands`, `orders`, `payments`, `coupons`, `bulk_enquiries`, `quotations`, `services`, `project_templates`, `customer_projects`, `tutorials`, `reviews`, `admin_users`, `audit_logs`).
2. **Payment Gateway Provider & Keys** (e.g., Razorpay/Cashfree) for server-side order creation & payment verification.
3. **Verified Brands, Manufacturing Services & Ready-Made Project Kits** — only brands, services, and kits actually offered by Hashan Projects will be published.
