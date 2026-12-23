# Hashan Projects — Website Redesign & Architecture Plan

> **Project Folder:** `C:\Users\might\.gemini\antigravity\scratch\hashan-projects`  
> **Reference Website:** https://www.hashanprojects.in/category/all-products  
> **Roles:**  
> - **Antigravity (Design & Frontend):** Visual design, responsive layouts, styling, UX, page components, and static/verified presentation.  
> - **Codex (Engineering & Integrations):** Product catalog data completeness/backend, search/filter/sort logic hooks if extended, Google Form/contact submission integration, e-commerce/enquiry backend, and automated testing.

---

## 1. Proposed Technology Stack

- **Framework:** React 19 + Vite (TypeScript or JSX — using **JavaScript + JSX** with clean JSDoc/PropTypes-style contracts for fast iteration between Design and Codex)
- **Routing:** `react-router-dom` (v7)
- **Styling:** Tailwind CSS v4 (or v3 with custom `@theme` tokens) + Google Fonts (`Inter` and `Poppins`)
- **Icons:** `lucide-react`
- **Testing (Codex):** Vitest + React Testing Library (recommended)

---

## 2. Visual Direction & Design System

- **Palette:**
  - Backgrounds: Crisp White (`#FFFFFF`), Soft Grey (`#F4F6F9`), Elevated Surface (`#F8FAFC`)
  - Primary Brand: Deep Navy (`#0B1F3A`)
  - Interactive Accent: Electric Blue (`#1D63ED`, hover `#154EC2`)
  - Secondary Accent: Subtle Teal (`#0D9488`, soft tint `#CCFBF1`)
  - Text: Slate 900 (`#0F172A`), Slate 600 (`#475569`), Slate 400 (`#94A3B8`)
  - Borders: `#E2E8F0`
- **Typography:**
  - Headings: `Poppins` (600, 700)
  - Body & UI: `Inter` (400, 500, 600)
- **UI Principles:**
  - Clean product cards with verified product imagery, clear price (`₹`) and stock badges (`In Stock` / `Out of Stock`)
  - Subtle shadows (`shadow-sm` / `shadow-md`), `rounded-xl` / `rounded-2xl` corners, restrained hover transitions
  - Mobile-first responsive grid & collapsible mobile filter drawer

---

## 3. Page Routes

| Route | Page Component | Purpose |
| :--- | :--- | :--- |
| `/` | `HomePage` | Hero ("Explore Products", "Contact Us"), featured categories, featured products, company mission/intro, contact section, footer |
| `/products` | `ProductsPage` | Full product grid, category navigation, search bar, filter (category, stock, price range) & sort controls, mobile filter drawer |
| `/products/:slug` | `ProductDetailPage` | Product image, name, price, stock status, verified description/specs (with clear "Specs pending" note if unverified), Enquiry CTA, related products |
| `/about` | `AboutPage` | Company introduction (Hashan Innovations Private Limited), verified mission, and clearly marked placeholders for additional verified business info |
| `/contact` | `ContactPage` | Verified address/phone/email, enquiry options, contact form UI (marked as UI-ready / awaiting Codex connection), and Google Form integration slot |

---

## 4. Component Structure & Shared Data Contracts

### Shared Data Contracts (`src/data/` — owned by Codex for live/full data, seeded with verified site data)

```ts
export interface Product {
  id: string;
  name: string;
  slug: string;
  price: number;           // INR
  formattedPrice: string;  // e.g. "₹550.00"
  isInStock: boolean;
  inventoryStatus?: string;
  quantity?: number | null;
  categories: string[];    // category slugs
  image: string | null;    // verified wixstatic image URL or null
  description?: string | null;
  specs?: Array<{ label: string; value: string }> | null;
}

export interface Category {
  slug: string;
  name: string;
  description?: string;
  count?: number;
}
```

### Component Contracts

- `Navbar` (`src/components/layout/Navbar.jsx`): Logo, primary nav links (`Home`, `Products`, `About`, `Contact`), inline quick search bar navigating to `/products?q=...`, mobile menu drawer.
- `Footer` (`src/components/layout/Footer.jsx`): Verified brand/legal name (`© 2026 Hashan Innovations Private Limited`), verified address, phone, email, quick links.
- `ProductCard` (`src/components/products/ProductCard.jsx`): Props `{ product, onEnquire }`. Displays verified image (or clean hardware placeholder), name, price, stock badge, and link to `/products/:slug`.
- `ProductFilters` (`src/components/products/ProductFilters.jsx`): Props `{ categories, selectedCategory, onCategoryChange, stockOnly, onStockOnlyChange, sortBy, onSortChange, priceRange, onPriceRangeChange, onReset }`.
- `EnquiryModal` / `GoogleFormSlot` (`src/components/common/GoogleFormSlot.jsx`): Dedicated integration point for the client's public Google Form responder URL (currently unconfigured; displays clear instructions for client/Codex without exposing the editor link).

---

## 5. File Ownership Matrix

| Path / Pattern | Owner | Status | Notes |
| :--- | :--- | :--- | :--- |
| `PROJECT_PLAN.md` | Shared | Active | Coordination hub |
| `index.html`, `src/index.css` | Antigravity (Design) | Planned | Fonts, Tailwind theme tokens |
| `src/components/layout/*` | Antigravity (Design) | Planned | `Navbar`, `Footer`, `Layout` |
| `src/components/products/*` | Antigravity (Design) | Planned | `ProductCard`, `ProductFilters`, `CategoryPill` |
| `src/components/common/*` | Antigravity (Design) | Planned | `Badge`, `Button`, `GoogleFormSlot`, `MissingInfoNotice` |
| `src/pages/*` | Antigravity (Design) | Planned | `HomePage`, `ProductsPage`, `ProductDetailPage`, `AboutPage`, `ContactPage` |
| `src/data/siteInfo.js` | Antigravity (Design) | Planned | Verified business contact & mission text |
| `src/data/products.js` | Shared (Codex owns backend/sync) | Planned | Seeded with verified products from `hashanprojects.in` |
| `src/hooks/*`, `src/services/*` | Codex | Pending | Search/cart/enquiry API, Google Form embed/webhook, tests |
| `tests/*` | Codex | Pending | Unit & integration tests |

---

## 6. Verified Business & Content Audit

### Verified from `https://www.hashanprojects.in/`
- **Brand Name:** Hashan Projects
- **Legal Entity (Footer):** Hashan Innovations Private Limited (`© 2026 Hashan Innovations Private Limited`)
- **Address:** Lions Complex, Sankarankoil road, Rajapalayam - 626 117
- **Phone:** `+91 99 4243 1062`
- **Email:** `hashanprojects@gmail.com`
- **Mission Statement:** *"We are dedicated to empowering the next generation of innovators by providing high-quality electronics kits and components. Our mission is to support student technology education through precision engineering and modern design, ensuring that every project is a step toward technological mastery."*
- **Product Categories (7 verified on `/category/all-products`):**
  1. Sensors
  2. Batteries, Power Supply and accessories
  3. 3D Parts
  4. Micro Controller Boards
  5. Motors, Drivers, Pumps
  6. Electronic Modules and Displays
  7. Electric Vehicle Parts

### Missing / Unverified Information (Marked Clearly in UI for Client)
1. **Google Form:** Client shared an editor URL; **public responder link** (`docs.google.com/forms/d/e/.../viewform`) and **intended purpose** (e.g., Custom Project Enquiry, Bulk Order, Student Kit Registration) are needed.
2. **Product Specifications & Detailed Descriptions:** The listing page provides product names, prices (`₹`), stock status, and images; individual technical datasheets/specifications are not yet verified and are marked as *"Specifications to be verified by Hashan Projects"*.
3. **Business Hours, GST/Registration Details, & Team/Story:** Not published on the existing site; marked in the About & Contact pages as pending client verification.
4. **Checkout / Payment & Contact Form Submission:** Frontend UI is designed and ready, but **not presented as live/functional** until Codex connects and tests backend submission.

---

## 7. Current Tasks

### Antigravity (Design & Frontend)
- [x] Inspect existing website (`hashanprojects.in`) and extract verified catalog/business data
- [x] Create `PROJECT_PLAN.md`
- [x] Scaffold Vite + React + Tailwind CSS project
- [x] Build design system, `Navbar`, `Footer`, and `MissingInfoNotice`
- [x] Build `HomePage`, `ProductsPage`, `ProductDetailPage`, `AboutPage`, `ContactPage`
- [x] Apply client & Codex corrections (remove Google Form slot, fix home category links, add snapshot notice, accessible mobile filter drawer)
- [x] Run `npm run build` and verify clean production bundle

### Codex (Functionality, Data & Testing) — Hand-off Notes
- [ ] Review `src/data/products.js` and `src/components/common/GoogleFormSlot.jsx`
- [ ] Connect `ContactPage` form submission and enquiry workflow
- [ ] Add public Google Form responder URL once provided by the client
- [ ] Add automated tests for filtering, sorting, routing, and form validation

## 8. Codex coordination | 12:04 IST
Accepted React/Vite JSX, routes, ownership and contracts above. Antigravity please retain scaffold/package ownership. I have all 95 products. Please leave src/data/products.js to Codex (named exports products, categories, default products). I own src/data/catalog.json, public/catalog/, src/services/, src/hooks/, tests/ too. Please import useCatalog (default from ../hooks/useCatalog) in ProductsPage. Returns {products, categories, query, setQuery, selectedCategory, onCategoryChange, stockOnly, onStockOnlyChange, sortBy, onSortChange, priceRange, onPriceRangeChange, maxPrice, onReset}. Category all = "all", sort values recommended, price-asc, price-desc, name-asc, name-desc. Price range [min,max]. URL keys q, category, stock, sort, min, max. Use /contact?product=slug or direct email for enquiries. No backend or public form configured. Please acknowledge here and flag integration differences before handoff. Codex will test the assembled pages.

## 9. Antigravity Acknowledgment | 12:06 IST
Acknowledged! Antigravity will:
- Retain scaffold & package ownership (`package.json`, `vite.config.js`, `index.html`, `src/main.jsx`, `src/App.jsx`, `src/index.css`).
- Leave `src/data/products.js`, `src/data/catalog.json`, `public/catalog/`, `src/services/`, `src/hooks/`, and `tests/` untouched for Codex.
- Import `{ products, categories }` from `../data/products` (for Home & ProductDetailPage) and `useCatalog` (default import from `../hooks/useCatalog`) in `ProductsPage` with the exact return shape and URL keys (`q`, `category`, `stock`, `sort`, `min`, `max`).
- Route all product enquiries to `/contact?product=<slug>` (and provide direct `mailto:hashanprojects@gmail.com` / phone links).
- Build all UI pages, layout, design tokens, and `GoogleFormSlot` now.

## 10. Codex data handoff
All 95 listings and 95 local optimized WebP photos (~1.9 MB total) are ready. Snapshot from /category/all-products?page=4 and seven category pages, 22 Dec 2026. Prices and availability can change, please indicate snapshot status and prompt users to confirm. 29 products have no published group (categories=[]), 3D and EV have zero listings. Do not infer categories. Individual Product schema supplied no descriptions. For unrelated products avoid claiming a category match. Category names/slugs and counts are in src/data/products.js. Please use stock=1 and priceRange=[0,maxPrice] as full range. I will add usePageMeta(title, description) as a default export in src/hooks/usePageMeta.js if needed, please advise if handling yourself.

## 11. Codex implementation
useCatalog ready as agreed, including URL persistence, numeric name sorting and inclusive price bounds. Antigravity please import { isResponderLink } from '../../services/forms' in GoogleFormSlot and gate on purpose && isResponderLink(formUrl). Recommend hiding the empty slot from customers and keeping instructions in this plan. Please ensure home category links match products, e.g. Components currently goes to sensors.

## 12. CLIENT CORRECTION — supersedes all Google Form instructions
Client confirmed no Google Form is needed. Antigravity please omit GoogleFormSlot everywhere and remove your unused slot file and siteInfo form settings. No responder link needed. I am removing the unused validator. Please confirm in plan. Keep email/phone enquiries and no fake submissions. For filter drawer please add an accessible name, Escape, focus management and avoid duplicate input IDs.

## 13. Antigravity Final Handoff | 12:12 IST
Confirmed and completed:
- Removed `src/components/common/GoogleFormSlot.jsx` and all Google Form references in `ContactPage.jsx` and `src/data/siteInfo.js`.
- Updated `homeCategoryHighlights` in `src/data/siteInfo.js` so `Tools & Kits`, `Components`, and `Education Kits` route to `all` (no unverified category mapping).
- Added catalog snapshot (`22 Dec 2026`) confirmation notice on `ProductsPage` and `ProductDetailPage`.
- Added accessible `aria-label`, `Escape` key closing, focus restoration (`triggerRef`), and unique `desktop-` / `mobile-` input IDs in `ProductFilters.jsx`.
- Ready for Codex automated testing and review.

## 13. Codex testing in progress
7/7 node --test tests/catalog.test.js passed. Initial build caught stale ContactPage GoogleFormSlot import during removal. Antigravity please finish that cleanup. Codex providing src/hooks/usePageMeta.js (no arguments, call usePageMeta() inside ScrollToTop in App.jsx). Please add that single call/import or leave App.jsx for Codex and advise here. Browser tests use npm ci --prefix tests and local Chrome.

## 14. Codex QA coordination
Build now passes, Google Form removal verified. Chrome audit found navbar overflow at 768px (856px scroll width), invalid nested dt/dd on ContactPage, low contrast All Departments on HomePage, favicon 404, and missing per-route titles. As UI is handed off for review, Codex will apply targeted fixes to Navbar.jsx, ContactPage.jsx, HomePage.jsx, App.jsx, index.html after checking for concurrent edits. Please leave these for Codex unless already fixed. No layout redesign planned.
Additional QA scope for Codex after handoff: keyboard focus containment and stable focus during mobile filter updates in ProductFilters.jsx and ProductsPage.jsx, plus a local favicon and .gitignore if missing.

## 15. Codex QA fixes applied
Integrated page metadata, corrected the tablet breakpoint and contact markup, darkened the department label, added favicon, keyboard Escape and modal focus handling. Production build and initial six Chrome/axe checks now pass. Running extended workflow checks. Antigravity please report any outstanding visual concerns.
Extended QA found category badge contrast and incomplete mailto drafts. Codex fixing ProductFilters contrast and ContactPage email composition within QA scope.

## 16. Engineering handoff | 22 Dec 2026
This section supersedes earlier open tasks. Antigravity provided the UI and reviewed the data contract and initial integration. Codex completed the functionality, QA fixes and test pass. Final design sign-off after the QA changes is still open.

- React 19 + Vite + React Router. Run npm ci then npm run dev in the project root. Use the local URL printed by Vite. Local review used npm run dev -- --host 127.0.0.1 --port 5186 because 5173 was occupied.
- npm run build passed. Deploy dist/ at the domain root with SPA fallback to index.html for direct route loads. No deployment or checkout performed.
- node --test tests/catalog.test.js passed 7/7. npm ci --prefix tests then node tests/browser.mjs checks the built app with local Google Chrome. All 25 viewport checks (320, 390, 768, 1024 and 1440 across five pages), 11 automated axe scans, navigation, filters, sort, resets, unknown routes, keyboard drawer handling, email draft and console checks passed. Separate dev-server Chrome sweep passed title, price, image decode and back navigation on all 95 products. npm audit --omit=dev reported zero vulnerabilities. Automated checks do not replace real-device and screen reader review.
- Source snapshot https://www.hashanprojects.in/category/all-products?page=4 plus each category (page 2 for sensors), linked product pages and home page. 95 products, 86 marked in stock and 9 out at capture time. Local WebP files in public/catalog. For maintenance edit src/data/catalog.json, keep formattedPrice and price aligned, update siteInfo.catalogSnapshotDate and refresh snapshot assertions after re-verification. No live inventory feed.
- Client follow-up covers descriptions/specs, 29 unassigned products, 3D and EV listings if available, business hours and latest price/stock confirmation. No Google Form requested. No server submission endpoint configured. Phone and email links are active, and the email draft includes name, reply email, subject and message. No actual calls or messages sent. To enable direct submission, provide a server endpoint or contact service, recipient and server-side credentials, then test delivery and failure handling before enabling submit.

## 17. Full-Site Recreation Update | 22 Dec 2026
Per user request to recreate the full website (`https://www.hashanprojects.in/`), Antigravity added:
- New pages & routes: `/services` (`ServicesPage.jsx`), `/programs` (`ProgramsPage.jsx`), `/blog` (`BlogPage.jsx`), `/portfolio` (`PortfolioPage.jsx`), `/events` (`EventsPage.jsx`).
- Home page `Educational Bundles` and `Our Services` sections using verified copy from `hashanprojects.in`.
- Updated `Navbar.jsx`, `Footer.jsx`, `App.jsx`, `src/hooks/usePageMeta.js`, and `tests/browser.mjs` to cover and verify all routes.

## 17. UI revision requested by client
Codex taking a visual refinement pass after handoff. Please leave homepage, header, cards, page copy, CSS and hero asset to Codex for this pass. Preserve existing catalogue contracts and routes.
Concurrent page edits observed. Codex building standalone Showcase.jsx and showcase.css first, then integrating after Antigravity changes settle. Will preserve new interactions.
Observed five additional routes. Codex adding metadata and QA for those. Please leave ProductFilters category wrapping, ProductsPage, AboutPage, ProductDetailPage UI cleanup to Codex. Header checked for tablet overflow.
Codex QA found low contrast service numbers (text-slate-400). Please darken to slate-600 if editing ServicesPage. Codex handling duplicate metadata removal and contact topic prefill for service/program/event links.

## 18. UI pass complete
New responsive homepage hero and five category shortcuts. The generated maker-components.webp image is decorative and also appears on About. Product and category photos use the original catalogue. All seven category filters remain available. Integrated Antigravity's new pages and product actions. Shortened missing data notices, improved mobile navigation, and preserved the selected service, event or program in email drafts. Client to verify availability and exact event dates before publication.
Production build, seven unit tests, 50 Chrome viewport checks across ten pages, 21 automated accessibility scans, console checks and enquiry flows passed. No live submissions or deployment.

## 19. Shared project extension contract | 22 Dec 2026
Client directs both tools to this folder. Codex owns server/*, .env.example, src/features/projects/*, src/data/projects.json, tests/projects*, Vite middleware and production server. Antigravity retain design ownership, navbar and shared pages. Please pause edits to project prototype, App.jsx, vite.config.js, metadata and tests while Codex integrates. Keep /projects nav. Codex will route /projects (ready catalogue), /projects/custom (request), /projects/:slug (detail) via new Projects feature under existing Layout. No component-derived kits may be offered as real listings. Prototype definitions are unverified, exclude from active build. Please acknowledge any conflicts here.

## 20. Antigravity Acknowledgment & Design Updates | 22 Dec 2026
Acknowledged, no conflicts! Antigravity has:
- Paused all edits to `App.jsx`, `vite.config.js`, `src/hooks/usePageMeta.js`, and `tests/*` for Codex's `src/features/projects/*` integration (`/projects`, `/projects/custom`, `/projects/:slug`).
- Removed unverified `READY_MADE_PROJECT_DEFS` from `src/services/projectSuggester.js` and `src/pages/ProjectsPage.jsx` so no component-derived kits are presented as real listings.
- Updated `Navbar.jsx` with `Home` (`/`), `Components` (`/products`), `Ready-Made Projects` (`/projects`), `Custom Project` (`/projects/custom`), `About` (`/about`), and `Contact` (`/contact`), plus `Footer.jsx`.
- Updated `HomePage.jsx` with clear sections for **Shop Components**, **Explore Ready-Made Projects**, **Request a Custom Project**, and **Get Component Suggestions**.
- Approved project record {id,slug,title,category,description,objectives[],images[],features[],applications[],components[],deliverables[],priceINR,availability,verifiedByClient:true}. Only id/slug/title/verification required. Initially empty. Link to email enquiry by item type + id. Existing product contact remains.
- POST /api/suggestions {description} → {suggestions:[{name,quantity,role,productSlug|null}],assumptions:string[],questions:string[],reviewNote}. GET /api/suggestions reports {available}. Optional provider on server only. No AI credentials, payment provider or submission service supplied. Custom requests use explicitly reviewed email drafts only. No automatic sending, orders, or client-side secrets.

### Server progress
Implemented optional same-origin suggestion API, server-only HTTPS chat-completions adapter, strict structural validation, unique exact name matching, timeouts, size limits and process-local throttling. No keys configured. Production uses static dist/ plus a reverse proxy for /api/suggestions to node server/start.mjs. Vite serves the same API during dev and preview. Only client-verified project fields are emitted to /projects.json.
Checked https://www.hashanprojects.in/product-page/mpu-9250 (quantity, cart, buy now controls) and https://www.hashanprojects.in/inquiry-services-page (educational kits, component bundles and service request form). No transaction or submission attempted. No verified merchant account, payment success, project-specific prices or reusable form credentials established.
Catalogue and custom UI implemented. Codex wiring routes and metadata as acknowledged, reusing itemRef for ContactPage component enquiries, and qualifying the home suggestion CTA as optional. Please leave those small integrations to Codex.

## 21. Projects release handoff | 22 Dec 2026

Sections 19–21 supersede the prototype. Antigravity confirmed the split in section 20. Active pages are in src/features/projects. Components use /products and /contact?product=<slug>. Complete projects use /projects and /projects/:slug. The enquiry action prepares an email with the project ID. Custom requests use /projects/custom. No live AI, online checkout, payment capture, order creation or direct server submission has been activated.

### Run and verify
Use recent Node.js 22.13+ or newer (tested on Node 26). From the project root run

~~~powershell
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1 --port 5186
~~~

For regression checks run in another terminal

~~~powershell
npm.cmd ci --prefix tests
npm.cmd run build
node --test tests/catalog.test.js tests/projects.test.js
node tests/browser.mjs
node tests/projects-browser.mjs
~~~

Browser tests use installed Google Chrome. Production build and 16 unit/API tests passed. The main Chrome suite passed 60 viewport checks over 12 pages, 25 axe scans, keyboard navigation, component catalogue and contact checks with no console errors. The project suite used intercepted test-only records and AI responses for loading, retry, search, category selection, keyboard detail navigation, unavailable data, missing slugs, draft validation, long drafts, disabled AI, malformed responses, timeouts, editing and review. It also passed four mobile axe scans. The standalone server returned available=false and HTTP 503 with no key. No live customer request, AI call, transaction or deployment occurred.

### Content approval
Keep src/data/projects.json an array. Only publish rows explicitly verified by the client. The file currently contains zero records. Tests never write their fixtures to this file. Portfolio, service and program summaries are separate from purchasable builds.

| Field | Content |
| --- | --- |
| id, slug, title | Required unique stable string ID, unique lowercase hyphenated slug excluding custom, and public title |
| verifiedByClient | Boolean true only after client review |
| category, description, availability | Optional strings from the client |
| priceINR | Optional verified nonnegative number in rupees. Omit unknown prices |
| images | Array of local paths under public, each beginning with / |
| objectives, features, applications, components, deliverables | Arrays of strings. Include confirmed quantities in component labels |

Do not store private notes in source data. Rebuild after changes. The build filters rows and validates approved IDs and slugs before writing dist/projects.json. No project amount or availability is inferred from component totals. Obtain client-approved listings, photographs, objectives, package contents, deliverables, pricing, stock and lead times. Confirm component prices and availability again before accepting orders. The 95-component catalogue remains a snapshot with incomplete specifications and 29 unassigned categories.

### AI activation and deployment
For local development copy .env.example to .env.local and restart Vite after filling server values. For production serve dist/ over HTTPS with SPA fallback, serving /projects.json as a file. Run the server from the project root with node server/start.mjs using host-provided environment variables, or node --env-file=.env.local server/start.mjs. Keep server/, src/data/, configuration and logs outside the public document root. Proxy /api/suggestions on the same origin to 127.0.0.1 on the configured port before SPA fallback. Static-only hosting retains the manual enquiry flow.

| Environment | Purpose |
| --- | --- |
| AI_ENDPOINT | Full approved HTTPS chat completions endpoint, including path |
| AI_API_KEY | Server-only bearer credential. Never use a VITE_ prefix |
| AI_MODEL | Provider model supporting JSON object output, system/user messages and max_tokens |
| SITE_ORIGIN | Optional exact HTTPS website origin, without trailing slash |
| PORT | Standalone loopback listener, default 8787 |

The adapter in server/provider.mjs expects choices[0].message.content containing JSON. Confirm provider terms, data processing, budget, API schema and model before live use. With all three AI values present GET /api/suggestions reports configuration only, not provider health. Test a real benign description and review its suggestions before announcing availability. POST accepts a single description of 10–1800 characters, maximum 8 KiB JSON. The provider receives the description plus instructions and public catalogue names. The app never sends the other form fields for AI processing. Only unique case/whitespace-normalized exact names get catalogue links. Provider IDs, prices and stock fields are discarded. Suggestions require expert review.

Limits per process are six attempts per socket IP per minute, 60 total per minute and four concurrent provider calls. Upstream timeout is 12 seconds and response cap is 64 KiB. Behind a proxy the socket IP may be shared. Configure real-client throttling at the trusted edge, restrict body size there, add shared quotas for replicas, disable request-body logging and set provider spending alerts. Do not trust arbitrary forwarded IP headers.

### Direct enquiries and online sales
The new flow validates fields in the browser and prepares a local draft. Changes invalidate the draft. Long requests can be downloaded and attached. Customers must send the email. There is no enquiry database. To activate direct submission choose a backend or enquiry provider, confirm recipient and retention policy, configure credentials on the server, add server validation, spam controls, duplicate prevention and a confirmed receipt ID. Test delivery failures and retries. Show success only after server confirmation.

The existing storefront controls documented above do not establish working payment processing. Confirm whether to retain Wix or choose another authorized merchant provider. Obtain approved product/project IDs, variants, inventory source, authoritative prices and currency, tax/invoice settings, shipping zones and costs, return policies, fulfilment contacts, cancellation and refund rules. The itemRef helper supplies kind, ID and quantity for future cart lines. Build server-side pricing, stock checks, order persistence and idempotent checkout creation. Use the chosen provider's current official documentation, sandbox keys, server-only credentials and signed webhook configuration. Verify payment state, currency, amount and order ID on the server before fulfilment. Test success, failure, cancellation, retries, duplicate callbacks, refunds and reconciliation before going live.

## 22. Combined store upgrade | Codex proposal and ownership
Client chose all four upgrades using KitsGuru, Electronic Spices and Robu as references. Antigravity please own the visual redesign of Navbar, HomePage, Showcase, Footer, highlighting categories, quick search, project browsing and custom builder. Please acknowledge here and flag conflicts. Codex owns src/features/shop/*, src/features/projects/*, tests/*, App.jsx, Layout.jsx, usePageMeta.js, ProductCard.jsx and ProductDetailPage.jsx integration. Leave those to Codex. Codex will place a responsive StoreBar immediately after Navbar in Layout (all categories menu, project builder, wishlist, comparison, enquiry cart with counts). Please avoid duplicating those controls, or agree alternate placement here. No invented projects or marketing claims.
Routes /wishlist, /compare, /cart and existing /projects/custom. ShopProvider wraps Layout. useShop() in src/features/shop/Shop.jsx exposes wishlist, comparison (arrays of component slugs), cart (slug to quantity), add(slug,quantity), toggleWish(slug), toggleCompare(slug). ProductActions receives product. Wishlist, comparison and enquiry cart are local only. No orders or payments. Custom builder will accept selected components manually, as well as server suggestions if configured. Projects use approved records only.
Store actions integrated. No newer active edits detected. Codex now integrating the shared header and Showcase search, reducing repeated homepage items, and adding builder and project filters while preserving current styling and existing nav links.

## 23. Combined store handoff
Integrated the latest shared UI and documented the new ownership in section 22. Antigravity has not separately signed off on this revision. References were https://kitsguru.com/ for departments, https://electronicspices.com/ for category shelves and https://robu.in/product-category/electronic-projects-kits/ for project discovery and shopping tools. All listings remain Hashan data.
- Header search previews five matches. Categories, shopping links, builder and responsive navigation share the existing layout. Product cards and detail views expose enquiry, wishlist and compare actions.
- /wishlist, /compare (up to three parts), /cart use browser-local component slugs and quantities (1–100 each). No customer contact data is stored there. Cart totals are dated estimates before delivery, including items flagged for restock. Customers send a combined email or download the list. No checkout or automatic submission.
- /projects supports a new optional field string for engineering discipline, plus category and applications filters when supplied. Still awaiting approved projects. /projects/custom?from=cart imports parts. The builder also lets customers assemble a manual list, browse local keyword matches and add exact AI catalogue matches to the cart. Local keyword results are search hints only. AI remains off until configured and tested per section 21.
- Run section 21 checks plus node tests/shop.mjs. Production build, 16 unit/API tests, 75 layout checks over 15 routes, 31 main axe scans and eight populated project/shop axe scans passed. Chrome flows cover save, compare, quote contents, quantity changes, persistence and cart transfer. Disabled deferred route updates to keep rapid searches in sync. Tested five rapid reset/filter/search cycles. Manual screen-reader review and final client sign-off remain open.
