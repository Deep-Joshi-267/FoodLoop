# FoodLoop

FoodLoop is a full-stack surplus food marketplace that connects local restaurants, cafes, bakeries, and cloud kitchens with customers for **discounted, pickup-only surplus food**—helping food businesses recover revenue on end-of-day inventory while reducing food waste.

---

## 1. Overview

FoodLoop operates as a two-sided marketplace:
- **Customers** browse active surplus food listings grouped by restaurant, search by item or business name, reserve items into a single-restaurant cart, place pickup reservations, and track or cancel active orders before the pickup window closes.
- **Restaurant Owners** onboard with their business details and showcase images, post surplus items (with optional AI-generated descriptions), manage active/expired/sold-out/deactivated listings, fulfill incoming customer reservations, view a live analytics dashboard, and query their own restaurant data through an AI Agent.

---

## 2. Tech Stack

- **Frontend (`client/`)**:
  - React 19 + Vite (`vite`)
  - Plain CSS (component- and page-scoped stylesheets)
  - `react-router-dom` (v7) for client-side routing
  - `recharts` for Analytics charts
  - `react-markdown` for rendering AI Agent responses
  - `@supabase/supabase-js` for authentication
- **Backend (`server/`)**:
  - Node.js + Express 5
  - Raw `pg` (`Pool`) — no ORM
  - `jose` for Supabase JWKS JWT verification
  - `multer` for local image uploads (`server/uploads/`)
  - `@google/genai` (Gemini API) for AI Agent chat and item description generation
- **Database**:
  - PostgreSQL (`users`, `restaurant_images`, `posted_items`, `customer_orders`, `order_items`)
- **Authentication**:
  - **Supabase (Auth only)**: Supabase handles user sign-up/sign-in and issues JWTs. All application data (users, listings, images, orders, analytics) is stored in our own PostgreSQL database, not in Supabase tables.

---

## 3. Architecture

### Folder Structure

```text
FoodLoop/
├── client/
│   ├── src/
│   │   ├── components/       # Reusable UI (common/, layout/, listings/)
│   │   ├── context/          # AuthContext, CartContext
│   │   ├── data/             # mockDeals.js (Landing), mockStores.js
│   │   ├── hooks/            # Custom hooks (e.g., useRequireAuth)
│   │   ├── pages/            # Route-level pages (Explore, StoreDetails, Setup, Analytics, AiAgent, etc.)
│   │   └── config/           # appConfig.js
│   └── package.json
└── server/
    ├── config/               # db.js (pg Pool)
    ├── controllers/          # Request/response handlers per domain
    ├── middleware/           # authMiddleware.js (JWKS), roleMiddleware.js
    ├── models/               # Raw SQL queries & transactions
    ├── routes/               # Express routers mounted under /api/*
    ├── uploads/              # Uploaded restaurant & item images
    └── server.js             # Express app entry point
```

### Authentication & Role Model

1. **JWT Verification**:
   - Supabase issues a JWT on login/signup.
   - The frontend sends `Authorization: Bearer <access_token>` to Express.
   - `verifySupabaseToken` (`server/middleware/authMiddleware.js`) verifies the token using Supabase's **JWKS** endpoint via `jose` (not the legacy shared JWT secret) and attaches `req.user` (`sub`, `email`, etc.).
2. **Role Assignment (Deliberate Design)**:
   - There is **no role picker** in the UI.
   - The user's role is determined by **which navbar button** they use at signup/login:
     - **"Sign In"** → `customer`
     - **"Partner with us"** → `restaurant_owner`
   - Role middleware (`requireCustomer`, `requireRestaurantOwner` in `server/middleware/roleMiddleware.js`) enforces role boundaries on protected API routes, and frontend route guards redirect users away from pages belonging to the other role—even on direct URL access.

---

## 4. Complete Customer Flow

1. **Landing Page** (`/`) → Customer clicks **"Sign In"** in the navbar.
2. **Onboarding (`EnterDetails.jsx`)**: New customers enter their `full_name`, `phone`, and `address`, synced to PostgreSQL `users`.
3. **Explore (`Explore.jsx`, `/explore`)**:
   - Displays distinct restaurant/business cards (`StoreCard.jsx`) for all businesses with active surplus items (`GET /api/posted-items?page=1&limit=15`).
   - Supports category filtering, live navbar search (`GET /api/search/suggestions?q=...` with 300ms debounce + `/explore?q=...` filtering), and 15-per-page pagination.
4. **Store Details (`StoreDetails.jsx`, `/store/:id`)**:
   - Shows the restaurant's name, pickup address, showcase images, and active surplus items (10 per page via `GET /api/posted-items?restaurant_id=:id&page=1&limit=10`).
5. **Reserve & Cart (`CartContext.jsx`, `FloatingCart.jsx`)**:
   - Clicking **RESERVE** adds the item to the cart (`localStorage`).
   - **Single-restaurant rule**: A cart can only hold items from one restaurant at a time.
   - `FloatingCart` shows the distinct item count (`cart.items.length`) and dynamically repositions above `<footer>` when scrolled near the bottom.
6. **Place Order (`PlaceOrder.jsx`, `/place-order`)**:
   - Submitting calls `POST /api/orders`.
   - Inside a PostgreSQL transaction (`BEGIN` / `COMMIT` / `ROLLBACK`), `orderModel.js` atomically decrements `available_quantity` on `posted_items` (`WHERE id = $1 AND available_quantity >= $2 AND is_deactivated = false AND pickup_end > now()`), generates a 6-digit `order_code`, and inserts into `customer_orders` and `order_items`. If any item lacks stock, the entire transaction rolls back.
7. **Order Placed & Order History (`OrderHistory.jsx`, `/order-history`)**:
   - Displays the reservation confirmation and `order_code`.
   - In Order History, customers can cancel an `ACTIVE` order (`PATCH /api/orders/:id/cancel`) as long as the pickup window (`pickup_end`) has not passed; once `pickup_end` passes, the order is locked and displays as `EXPIRED`.

---

## 5. Complete Restaurant Owner Flow

1. **Landing Page** (`/`) → Owner clicks **"Partner with us"** in the navbar.
2. **Onboarding (`Information.jsx`, `/information`)**:
   - Owner enters business details (`business_name`, `phone`, `address`) and uploads **2–4 showcase images** (`restaurant_images`).
3. **Items Management (`Setup.jsx`, `/setup`)**:
   - **Post Items Tab**:
     - **Page 1 (List View)**: Paginated (10/page via `GET /api/posted-items/mine?page=1&limit=10`) with search, computed status badges (`DEACTIVATED` > `SOLD OUT` > `EXPIRED` > `ACTIVE`), and soft-delete/deactivate (`PATCH /api/posted-items/:id/deactivate`).
     - **Page 2 (Post Form)**: Persists active view (`foodloop_setup_view`) and form draft (`foodloop_setup_draft`) in `sessionStorage` across refreshes (with an unsaved-changes confirmation `<Modal>` on **← Back to Items**). Includes **AI Generate** (`POST /api/ai-agent/generate-description`) to draft a 20–25 word item description from the item name, and requires **1 item image** (`POST /api/posted-items`).
   - **Reserved Items Tab**:
     - Paginated (10/page via `GET /api/orders/received?page=1&limit=10`) with search and computed order status (`CANCELLED`, `FULFILLED`, `EXPIRED`, `ACTIVE`).
     - Owners click **Fulfill** (`PATCH /api/orders/:id/fulfill`) when the customer picks up the order; fulfillment is locked once `pickup_end` passes.
4. **Analytics Dashboard (`Analytics.jsx`, `/analytics`)**:
   - Fetches `GET /api/analytics` (`AnalyticsModel.getRestaurantAnalytics`):
     - **KPIs**: `total_revenue` (all-time fulfilled), `revenue_today` (IST), `revenue_this_month` (IST), `total_items_posted`, `items_posted_today`, `active_listings`, `total_orders`, `orders_today`, `orders_fulfilled`, `orders_cancelled`, `orders_expired`, `orders_fulfilled_today`.
     - **Charts**: Revenue & Orders Trend (last 30 days), Order Status Breakdown (donut), Top Selling Items (fulfilled, horizontally scrollable on mobile), and Category Breakdown (fulfilled, horizontally scrollable on mobile).
5. **AI Agent (`AiAgent.jsx`, `/ai-agent`)**:
   - Uses a **snapshot-based architecture** (`POST /api/ai-agent/chat`):
     - The AI never queries PostgreSQL directly.
     - Express assembles a pre-scoped JSON snapshot for **only** `req.user.sub` (`analytics`, latest 50 `posted_items` with IST timestamps, and `recent_orders_last_30_days` with `LIMIT 200`, `customer_phone`, IST `created_at`, and computed `displayStatus`).
     - This structurally prevents the AI from ever accessing or discussing another restaurant's data.

---

## 6. Key Architectural Decisions

- **Atomic Stock Management**: Guarded SQL `UPDATE`s inside a `pg` transaction prevent overselling under concurrent requests, with full `ROLLBACK` if any item in a multi-item order fails.
- **Soft Deletion Everywhere**: `posted_items` are never hard-deleted (`is_deactivated = true`), and `customer_orders` are never deleted (status-tracked as `active`, `fulfilled`, `cancelled`), preserving order history and analytics integrity.
- **Computed Status Fields**: Item and order statuses (`EXPIRED`, `SOLD OUT`, `DEACTIVATED`, `ACTIVE`, `FULFILLED`, `CANCELLED`) are computed dynamically from `is_deactivated`, `available_quantity`, `pickup_end`, and `status` rather than relying on background cron jobs.
- **Role-Based Route Protection**: Enforced both on the backend (`requireCustomer` / `requireRestaurantOwner`) and frontend route guards.
- **Snapshot-Based AI Data Isolation**: Pre-scoping the AI's context on the server guarantees tenant isolation at the data layer.
- **IST Timezone Handling**: All "today", "this month", and 30-day calculations use `Asia/Kolkata` (`IST`).

---

## 7. Database Schema

1. **`users`**: `id` (UUID, PK, matches Supabase `sub`), `email`, `role` (`'customer' | 'restaurant_owner'`), `full_name`, `phone`, `address`, `business_name`, `created_at`, `updated_at`.
2. **`restaurant_images`**: `id` (PK), `user_id` (FK → `users.id`), `image_url`, `display_order`, `created_at`.
3. **`posted_items`**: `id` (PK), `user_id` (FK → `users.id`), `name`, `category`, `description`, `price`, `total_quantity`, `available_quantity`, `is_veg`, `pickup_start`, `pickup_end`, `image_url`, `is_deactivated`, `created_at`, `updated_at`.
4. **`customer_orders`**: `id` (PK), `customer_id` (FK → `users.id`), `restaurant_id` (FK → `users.id`), `order_code`, `total_price`, `status` (`'active' | 'fulfilled' | 'cancelled'`), `created_at`, `updated_at`.
5. **`order_items`**: `id` (PK), `order_id` (FK → `customer_orders.id`), `posted_item_id` (FK → `posted_items.id`), `item_name`, `price_per_unit`, `quantity`.

---

## 8. API Endpoints

### Auth & Users
- `POST /api/auth/sync` *(Authenticated)* — Syncs Supabase user into PostgreSQL `users`.
- `GET /api/users/me` *(Authenticated)* — Returns current user profile.
- `PUT /api/users/me` *(Authenticated)* — Updates current user profile details.

### Restaurant Images
- `GET /api/restaurant-images` *(Restaurant Owner)* — Lists owner's showcase images.
- `POST /api/restaurant-images` *(Restaurant Owner)* — Uploads 2–4 showcase images.

### Posted Items & Search
- `GET /api/posted-items` *(Public)* — Lists active surplus items & grouped stores (supports `category`, `restaurant_id`, `page`, `limit`).
- `GET /api/posted-items/mine` *(Restaurant Owner)* — Lists owner's posted items with pagination (`page`, `limit`).
- `POST /api/posted-items` *(Restaurant Owner)* — Creates a new surplus item with 1 required image.
- `PATCH /api/posted-items/:id/deactivate` *(Restaurant Owner)* — Soft-deactivates an item.
- `GET /api/search/suggestions` *(Customer)* — Returns up to 3 matching active item names and 3 active restaurants.

### Orders
- `POST /api/orders` *(Customer)* — Atomically reserves items and creates an order.
- `GET /api/orders/mine` *(Customer)* — Lists customer's order history.
- `PATCH /api/orders/:id/cancel` *(Customer)* — Cancels an active order before `pickup_end`.
- `GET /api/orders/received` *(Restaurant Owner)* — Lists incoming orders with pagination (`page`, `limit`).
- `PATCH /api/orders/:id/fulfill` *(Restaurant Owner)* — Marks an active order as fulfilled before `pickup_end`.

### Analytics & AI Agent
- `GET /api/analytics` *(Restaurant Owner)* — Returns KPIs, 30-day trends, status breakdown, top selling items, and category breakdown.
- `POST /api/ai-agent/chat` *(Restaurant Owner)* — Answers questions using the restaurant's pre-scoped data snapshot.
- `POST /api/ai-agent/generate-description` *(Restaurant Owner)* — Generates a 20–25 word food description from an item name.

---

## 9. Setup / Running Locally

### Prerequisites
- Node.js (v20+)
- PostgreSQL database
- Supabase project (for Auth)
- Google Gemini API key

### Environment Variables
- **`server/.env`**:
  - `PORT` (default `5000`)
  - `CLIENT_URL` (default `http://localhost:5173`)
  - `DATABASE_URL` (PostgreSQL connection string)
  - `SUPABASE_URL` (for JWKS verification)
  - `GEMINI_API_KEY`
  - `GEMINI_MODEL` (optional, defaults to `gemini-3.5-flash-lite`)
- **`client/.env`**:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
  - `VITE_API_URL` (optional, defaults to `http://localhost:5000`)

### Install & Run
```bash
# 1. Backend
cd server
npm install
node --watch server.js

# 2. Frontend (in a separate terminal)
cd client
npm install
npm run dev
```

---

## 10. Known Limitations & Future Scope

### Current Scope
This platform is currently built for **pickup/takeaway orders only**—customers reserve and physically collect their food from the restaurant within the stated pickup window. There is no payment processing, delivery, or real-world location/mapping in the current version; checkout is a reservation action and pickup confirmation is performed manually by the restaurant via the **Fulfill** action.

### Future Scope
Pickup-only was a deliberate design choice early in the project to keep the scope focused and achievable, not an oversight. Planned future enhancements include:
- **Payment Gateway Integration** (e.g., Razorpay) so customers can pay at reservation time rather than on pickup, with corresponding refund logic for cancellations.
- **Delivery Fulfillment** alongside pickup, requiring delivery partner/rider logistics, live order tracking, and address-based routing.
- **Real-World Location & Maps Integration** (e.g., browser Geolocation API and/or a mapping service) for true "nearby deals" discovery and distance-based sorting.

### Other Current Limitations
- **AI Agent Topic Refusal**: Guardrails against off-topic questions are prompt-based (`systemInstruction`), not a hard technical filter.
- **Real-Time Updates**: Live updates exist where explicitly built (e.g., Order History polling and focus-triggered re-fetches on Explore), rather than via WebSockets across all views.
