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

/* ───────────── Accounts (sign up / sign in) ─────────────
   Supabase: bcrypt-hashed passwords checked inside the database (see
   supabase/schema.sql). Local demo mode: accounts live in this browser,
   with SHA-256 hashed passwords. */
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const localAccounts = () => Store.get("accounts", []);
const publicPart = ({ id, role, name, mobile, department }) => ({ id, role, name, mobile, department: department || null });
const friendly = (error) => {
  const m = error?.message || String(error);
  if (/Could not find the function|does not exist|schema cache/i.test(m)) return "Accounts aren’t set up on the server yet. Ask the admin to run supabase/schema.sql in Supabase.";
  return m.replace(/^.*?ERROR:\s*/, "");
};
const valid = { mobile: (m) => /^[6-9]\d{9}$/.test(m) };

export const Auth = {
  async register({ id, role, name, mobile, department, password }) {
    id = id.trim().toUpperCase(); name = name.trim(); mobile = mobile.trim();
    if (!["student", "staff"].includes(role)) throw new Error("Only student and staff accounts can be created here.");
    if (id.length < 3) throw new Error("Please enter a valid ID.");
    if (name.length < 2) throw new Error("Please enter your full name.");
    if (!valid.mobile(mobile)) throw new Error("Enter a valid 10-digit mobile number.");
    if (password.length < 6) throw new Error("Password must be at least 6 characters.");
    if (Remote.mode === "supabase") {
      const { data, error } = await sb.rpc("register_account", { p_id: id, p_role: role, p_name: name, p_mobile: mobile, p_department: department || "", p_password: password });
      if (error) throw new Error(friendly(error));
      return data;
    }
    const all = localAccounts();
    if (all.some((a) => a.id === id)) throw new Error("An account with this ID already exists. Please sign in.");
    if (all.some((a) => a.role === role && a.mobile === mobile)) throw new Error("This mobile number is already registered.");
    const salt = crypto.getRandomValues(new Uint32Array(2)).join("");
    const acc = { id, role, name, mobile, department: department?.trim() || null, salt, hash: await sha(salt + password), createdAt: Date.now() };
    Store.set("accounts", [...all, acc]);
    return publicPart(acc);
  },
  async login(login, role, password) {
    login = login.trim();
    if (Remote.mode === "supabase") {
      const { data, error } = await sb.rpc("login_account", { p_login: login, p_role: role, p_password: password });
      if (error) throw new Error(friendly(error));
      return data;
    }
    const a = localAccounts().find((x) => x.role === role && (x.id === login.toUpperCase() || x.mobile === login));
    if (!a || a.hash !== (await sha(a.salt + password))) throw new Error("Wrong ID / mobile number or password.");
    return publicPart(a);
  },
  async adminExists() {
    if (Remote.mode === "supabase") {
      const { data, error } = await sb.rpc("admin_exists");
      if (error) throw new Error(friendly(error));
      return !!data;
    }
    return localAccounts().some((a) => a.role === "admin");
  },
  async setupFirstAdmin({ id, name, mobile, password }) {
    if (!valid.mobile(mobile.trim())) throw new Error("Enter a valid 10-digit mobile number.");
    if (password.length < 8) throw new Error("Admin password must be at least 8 characters.");
    if (Remote.mode === "supabase") {
      const { data, error } = await sb.rpc("setup_first_admin", { p_id: id, p_name: name, p_mobile: mobile.trim(), p_password: password });
      if (error) throw new Error(friendly(error));
      return data;
    }
    if (await this.adminExists()) throw new Error("An admin account already exists. Please sign in.");
    const salt = crypto.getRandomValues(new Uint32Array(2)).join("");
    const acc = { id: id.trim().toUpperCase(), role: "admin", name: name.trim(), mobile: mobile.trim(), department: null, salt, hash: await sha(salt + password), createdAt: Date.now() };
    Store.set("accounts", [...localAccounts(), acc]);
    return publicPart(acc);
  },
  async listAccounts(adminId, password) {
    if (Remote.mode === "supabase") {
      const { data, error } = await sb.rpc("list_accounts", { p_admin_id: adminId, p_password: password });
      if (error) throw new Error(friendly(error));
      return data;
    }
    await this.login(adminId, "admin", password); // throws if wrong
    return localAccounts().map((a) => ({ ...publicPart(a), created_at: new Date(a.createdAt).toISOString() })).reverse();
  },
};
window.Auth = Auth;
