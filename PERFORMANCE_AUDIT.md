# Performance audit

## Audit history

### Round 1 — 2026-09-16 (baseline `6de1306`)
- Production build: 3.00 seconds; 3,317 transformed modules; initial JS bundle 1,158.47 kB minified / 323.67 kB gzip (+ 843.22 kB Lucide chunk).
- Introduced route-level lazy loading, tree-shaken Lucide imports, lazy Socket.IO loading, service-worker shell caching, session-cached API deduplication, bulk menu lookups in order/parcel creation, and initial compound indexes.

### Round 2 — 2026-12-02 (Vite 8 + Rolldown, Express 5, Mongoose 9, Full-Stack Query & Bundle Pass)

#### Backend query & database improvements
- **MongoDB connection pooling** (`server/src/config/db.js`): configured `maxPoolSize: 20`, `serverSelectionTimeoutMS: 10000`, and `socketTimeoutMS: 45000`.
- **Additional compound indexes**:
  - `User`: `{ branchId: 1, isActive: 1 }` and `{ role: 1 }`
  - `MenuItem`: `{ branchId: 1, availability: 1, category: 1 }`
  - `Order`: `{ branchId: 1, cashierId: 1, status: 1, createdAt: -1 }`
- **Eliminated N+1 queries and redundant counts**:
  - `orderController.addItemsToOrder`: replaced per-item `MenuItem.findById` loop with a single batched `MenuItem.find({ _id: { $in } }).select(...).lean()` query.
  - `orderController.getAllOrders`: derived `total` from the concurrent `statsQuery` aggregation, eliminating a redundant `Order.countDocuments(filter)` scan per page load.
  - `orderController.bulkUpdateItemStatus`: batch-loaded orders with `$in` instead of sequential `Order.findById` calls.
  - `kitchenController.startCookingItems` & `markItemsReady`: batch-fetched `Order` and `ParcelOrder` documents concurrently via `Promise.all` instead of sequential fallback lookups.
  - `kitchenController.getKitchenStats`: ran today's projected `.lean()` query + `placed` count + `in-kitchen` count concurrently via `Promise.all` (3 sequential queries → 1 round-trip).
- **Revenue analytics `$facet` & concurrency pass** (`server/src/controllers/revenueController.js`):
  - `getDailyRevenue`: collapsed 4 sequential `Order.aggregate` scans into 1 `$facet` pipeline run concurrently with `Expense.aggregate` (5 sequential round-trips → 1 concurrent round-trip).
  - `getMonthlyRevenue`: collapsed summary + daily breakdown into `$facet`, run concurrently with top items and expenses (4 sequential → 1 concurrent round-trip).
  - `getYearlyRevenue`: collapsed summary/monthly/quarterly into `$facet` and yearly expenses/category breakdown into `$facet`, run concurrently with category performance (6 sequential → 1 concurrent round-trip).
  - `getRevenueComparison` & `getRevenueTrends`: parallelized sequential aggregations with `Promise.all`.
- **Single-pass lean aggregations**: `cashierController.getDailySummary` and `getCashierStats` now use `.select(...).lean()` and single-pass loops; `roleController`, `permissionController`, `orderController.getOrderById`, and `orderController.getItemsByStatus` use `.lean()` for read-only payloads.

#### Frontend bundle, caching & asset improvements
- **Removed unused dependencies & dead assets**:
  - Removed `framer-motion` and unused `react-icons`, shrinking `NotFound` chunk from **113.08 kB → 0.94 kB** (`0.55 kB` gzip).
  - Removed 1.52 MB of unreferenced public assets (`logo.png`, `restomanager.png`, `vite.svg`) and 11 unused 0-byte files, reducing `client/dist/` from ~3.1 MB to **1.5 MB**.
  - Deduplicated 5 identical role layouts into a single lazy `RoleLayout` chunk and re-exported shared Admin/Manager views (`TableDashboard`, `MenuManagement`, `ExpenseManagement`, `AllOrders`, `TableDetails`).
- **Vite 8 / Rolldown vendor code-splitting** (`client/vite.config.js`):
  - App entry chunk (`index`): **30.36 kB** minified / **10.21 kB** gzip (separated from vendor code for clean cache invalidation).
  - `react-vendor`: **256.98 kB** / **81.59 kB** gzip (immutable browser cache across deploys).
  - `axios`: **59.77 kB** / **22.29 kB** gzip.
  - `socket-vendor`: **42.06 kB** / **13.12 kB** gzip (strictly lazy-loaded after login, not preloaded on `/auth/login`).
  - `charts-vendor`: **448.30 kB** / **126.18 kB** gzip (strictly lazy-loaded on `/admin/revenue-dashboard`; route app chunk is **32.74 kB** / **9.77 kB** gzip).
  - Production build time: **~260–310 ms** (down from 2.40–3.00 s).
- **Render & runtime optimizations**:
  - `CreateOrder.jsx`: memoized filtered menu and replaced O(N×M) `cart.find()` inside menu rendering with an O(1) `Map` lookup; added `loading="lazy" decoding="async"` on menu images.
  - `TableDashboard.jsx`: memoized filtered list and stats, subscribed to live `tableUpdated` socket events.
  - Fixed `client/index.html` preconnect/dns-prefetch host to match the production API origin (`restaurant-management-system-7r81.onrender.com`).

## Verification
- Backend unit tests (`npm --prefix server test`): passing (indexes, dashboard stats, order filters, security helpers, performance query guards).
- Frontend unit tests (`npm --prefix client test`): passing (cache, SW offline fallback, auth deployment, dashboard/dine-in/waiter contracts, audit & performance regressions).
- ESLint 10 (`npm --prefix client run lint`): 0 errors, 0 warnings.
- Security audit (`npm audit` across root, `client`, `server`): 0 vulnerabilities.
- Production build (`npm --prefix client run build`): ~260 ms, zero chunk-size warnings.

## Remaining hosting considerations
1. The free-tier Render backend sleeps when idle (~22 s cold start on first uncached visit); switching to an always-on instance eliminates cold-start TTFB.
2. Add real-user Web Vitals telemetry and server p95/p99 endpoint timing once deployed on an always-on host.
