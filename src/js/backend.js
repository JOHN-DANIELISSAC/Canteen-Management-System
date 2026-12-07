/* ==========================================================================
   Supabase backend
   The UI reads from a local cache (fast, synchronous). On page load the cache
   is filled from Supabase; every write goes to the cache first and is then
   saved to Supabase; Realtime pushes other devices' changes into the cache.
   With no keys, or tables not created yet, the app runs in local demo mode.
   ========================================================================== */
import { createClient } from "@supabase/supabase-js";
import "./core.js";

const env = import.meta.env;
const URL = env.NEXT_PUBLIC_SUPABASE_URL || env.VITE_SUPABASE_URL;
const KEY_ = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const sb = URL && KEY_ ? createClient(URL, KEY_, { auth: { persistSession: false } }) : null;

const row = (o) => ({
  id: o.id, canteen: o.canteen, category: o.category, status: o.status, student_id: o.student.id,
  total: o.total, created_ms: o.createdAt, data: o, updated_at: new Date().toISOString(),
});

const Remote = {
  mode: "local",          // "supabase" once connected
  configured: !!sb,
  error: null,
  async saveOrders(list) {
    if (this.mode !== "supabase" || !list?.length) return;
    const { error } = await sb.from("orders").upsert(list.map(row));
    if (error) { console.warn(error); toast("Couldn’t save to the server — " + esc(error.message), "warn"); }
  },
  async saveOverride(id, o) {
    if (this.mode !== "supabase") return;
    const { error } = await sb.from("menu_overrides").upsert({ item_id: id, price: o.price ?? null, available: o.available ?? null, updated_at: new Date().toISOString() });
    if (error) { console.warn(error); toast("Couldn’t save menu change — " + esc(error.message), "warn"); }
  },
  async nextToken(canteenId) {
    const { data, error } = await sb.rpc("next_token", { p_canteen: canteenId, p_day: todayKey() });
    if (error) throw error;
    return Number(data);
  },
};
window.Remote = Remote;

const timeout = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error("Supabase did not answer in time")), ms));

function mergeOrder(o) {
  const all = Store.orders();
  const i = all.findIndex((x) => x.id === o.id);
  if (i >= 0) all[i] = o; else all.unshift(o);
  all.sort((a, b) => b.createdAt - a.createdAt);
  Store.set("orders", all);
}

export async function initBackend() {
  if (!sb) return Remote;
  try {
    const since = Date.now() - 30 * 864e5;
    const [o, m] = await Promise.race([
      Promise.all([
        sb.from("orders").select("data").gte("created_ms", since).order("created_ms", { ascending: false }).limit(2000),
        sb.from("menu_overrides").select("item_id,price,available"),
      ]),
      timeout(12000),
    ]);
    if (o.error) throw o.error;
    if (m.error) throw m.error;

    Store.set("orders", o.data.map((r) => r.data));
    const ov = {};
    m.data.forEach((r) => {
      ov[r.item_id] = {};
      if (r.price !== null) ov[r.item_id].price = Number(r.price);
      if (r.available !== null) ov[r.item_id].available = r.available;
    });
    Store.set("menuOverrides", ov);
    Remote.mode = "supabase";

    sb.channel("vcw-canteen-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, (p) => {
        if (!p.new?.data) return;
        mergeOrder(p.new.data);
        Sync.emit("order:remote");
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "menu_overrides" }, (p) => {
        const r = p.new; if (!r?.item_id) return;
        const ov = Store.overrides(); ov[r.item_id] = {};
        if (r.price !== null) ov[r.item_id].price = Number(r.price);
        if (r.available !== null) ov[r.item_id].available = r.available;
        Store.set("menuOverrides", ov);
        Sync.emit("menu");
      })
      .subscribe();
  } catch (e) {
    Remote.mode = "local";
    Remote.error = e?.message || String(e);
    console.warn("[VCW Canteen] Supabase unavailable, running in local demo mode:", Remote.error);
  }
  return Remote;
}

/* Every page calls this first. The page waits at most ~1.5 s for Supabase; if it
   is slower, the page draws from the local cache and refreshes when data lands. */
let pending;
export async function boot() {
  if (!sb) return Remote;
  pending = pending || initBackend().then((r) => { if (r.mode === "supabase") Sync.emit("order:remote"); return r; });
  await Promise.race([pending, new Promise((r) => setTimeout(r, 1500))]);
  return Remote;
}
