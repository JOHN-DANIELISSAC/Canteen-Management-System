# VCW Smart Canteen — Canteen Management System

A web-based canteen ordering and management system for **Vellalar College for Women, Erode**.
Students pre-order food from the three campus outlets, pay with GPay and collect at the counter.
Canteen staff run a live kitchen board, and the administration sees every order, the food
schedule, menus and reports in one place.

## The three outlets

| | Annapoorna Canteen | Kaveri Kitchen | Madhuram Bakery |
|---|---|---|---|
| Type | Main canteen | Live kitchen | Bake house |
| Order time | 8:00 – 10:00 AM | 8:00 – 10:00 AM | 8:00 – 10:00 AM |
| Food / cake received | 1:00 PM | 1:00 PM (prepared on the spot) | 12:45 PM |
| Evening | 4:00 – 5:00 PM | 4:00 – 5:00 PM (only) | 4:00 – 5:00 PM |
| Snacks | Available anytime | Available anytime | Cakes & cupcakes |
| Payment | GPay (online) | GPay or cash at pickup | GPay (online) |

Menus are split into **Breakfast**, **Lunch** and **Snacks**. Each category opens and closes
by the time of day: breakfast and lunch are ordered 8:00 – 10:00 AM, and snacks anytime from
8 AM to 5 PM.

## What's inside

| Page | Who | What it does |
|---|---|---|
| `index.html` | Everyone | Landing page: outlets, daily schedule, how it works |
| `login.html` | Everyone | Student, Staff and Admin sign-in |
| `student.html` | Students | Choose canteen → menu → cart → GPay QR (exact amount) → token → **My Orders** with live tracking and "food is ready" notifications |
| `staff.html` | Canteen staff | Kitchen board per canteen: New → Preparing → Ready → Collected, pickup-code check, cash to collect |
| `admin.html` | Administration | Live overview, Breakfast / Lunch / Snacks order lists, reports (revenue, top dishes, CSV export), menu prices and sold-out switch, food schedule |
| `rules.html` | Everyone | How to use, timings, ordering rules, conduct, disciplinary actions, help and refunds |

A cart holding breakfast and lunch is placed as separate orders, one token per pickup time.
Completed orders flow into the admin reports.

## Run it

```bash
npm install
```

```bash
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173). To make a production build in `dist/`:

```bash
npm run build
```

### Demo clock

Ordering depends on the time of day, so the top bar has a **Demo clock**. Set it to, for
example, 9:15 AM to try pre-orders at any hour. Every open tab follows it.

### Try the live flow on one laptop

Open three tabs: sign in as **Student** in one, **Staff** in another and **Admin** in the third.
Each role keeps its own sign-in. Place an order as the student, then press *Start preparing* →
*Mark ready* on the staff board. The student tab shows the notification and the tracker moves.

## Supabase (real backend)

Without Supabase the app runs fully in the browser (local demo mode). To share orders between
phones and laptops:

1. Copy `.env.example` to `.env` and fill in your project URL and publishable key.
2. In Supabase open **SQL Editor**, paste `supabase/schema.sql` and press **Run**. This creates
   the `orders`, `menu_overrides` and `token_counters` tables, the `next_token` function and
   Realtime.
3. Restart `npm run dev`. **Admin → Data & system** shows "Connected to Supabase".

> **Before real use:** sign-in is checked on the page only, and `schema.sql` contains open
> *demo* RLS policies. For production, move logins to Supabase Auth (or the college ERP) and
> tighten the policies: students read and insert their own orders, staff update their canteen,
> admins see everything.

## Deploy

**Vercel (recommended):**

1. Go to [vercel.com/new](https://vercel.com/new) and import this GitHub repository.
2. Vercel reads `vercel.json` (Vite, `npm run build`, output `dist`), so leave the build settings as they are.
3. Under **Environment Variables** add `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, then press **Deploy**.
4. Every push to `main` redeploys automatically.

**Netlify:** import the repo with build command `npm run build`, publish folder `dist`, and the same
two environment variables.

## Project structure

```
index.html  login.html  student.html  staff.html  admin.html  rules.html
src/
  css/style.css        design system: ivory, college emerald, antique gold
  js/data.js           outlets, schedules, menus, order statuses
  js/core.js           clock, cache, cross-tab sync, header/footer, motion
  js/backend.js        Supabase: load, save, realtime, token numbers
  pages/*.js           one script per page
public/img/            dish photos, GPay QR, favicon
supabase/schema.sql    database tables, policies, realtime
```

## Credits

Dish photographs are from Wikimedia Commons under their own licences; see
[`CREDITS.md`](CREDITS.md).
