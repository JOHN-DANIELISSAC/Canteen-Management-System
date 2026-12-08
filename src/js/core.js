/* ==========================================================================
   VCW Smart Canteen — core: clock, storage, sync, session, chrome, motion
   No backend: everything lives in localStorage and is shared live between
   open tabs (student ⇄ staff ⇄ admin) through BroadcastChannel.
   ========================================================================== */
import "./data.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const rupee = (n) => "₹" + Number(n).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const rupee2 = (n) => "₹" + Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const KEY = (k) => "vcw.canteen." + k;

/* ───────────────────────────── Clock ─────────────────────────────
   A demo clock lets reviewers try the time rules (8–10 AM cut-off etc.)
   at any hour. "offset" is stored in ms and ticks with real time. */
const Clock = {
  offset() { return Number(localStorage.getItem(KEY("clockOffset")) || 0); },
  isDemo() { return localStorage.getItem(KEY("clockOffset")) !== null; },
  now() { return new Date(Date.now() + this.offset()); },
  minutes(d = this.now()) { return d.getHours() * 60 + d.getMinutes(); },
  setTo(hhmm) {
    if (!hhmm) { localStorage.removeItem(KEY("clockOffset")); }
    else {
      const [h, m] = hhmm.split(":").map(Number);
      const t = new Date(); t.setHours(h, m, 0, 0);
      localStorage.setItem(KEY("clockOffset"), String(t - Date.now()));
    }
    Sync.emit("clock");
  },
};
const toMin = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
const fmtTime = (d) => new Date(d).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).replace(/\s?(am|pm)/i, (x) => " " + x.trim().toUpperCase());
const fmtHM = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); const d = new Date(); d.setHours(h, m); return fmtTime(d); };
const fmtDate = (d) => new Date(d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
const todayKey = (d = Clock.now()) => d.toISOString().slice(0, 10);
const ago = (t) => { const s = Math.max(0, Math.round((Clock.now() - t) / 1000)); if (s < 60) return "just now"; const m = Math.round(s / 60); if (m < 60) return m + " min ago"; return Math.floor(m / 60) + " h " + (m % 60) + " m ago"; };

/* Is a category open for ordering right now at a canteen? */
function windowState(canteen, cat, now = Clock.now()) {
  const w = canteen.windows[cat];
  const m = Clock.minutes(now), a = toMin(w.order[0]), b = toMin(w.order[1]);
  if (m < a) return { open: false, reason: `Opens at ${fmtHM(w.order[0])}`, until: null };
  if (m >= b) return { open: false, reason: cat === "snacks" ? "Closed for today" : `Pre-order closed at ${fmtHM(w.order[1])}`, until: null };
  return { open: true, reason: `Order till ${fmtHM(w.order[1])}`, left: b - m };
}
function canteenOpen(c, now = Clock.now()) {
  const m = Clock.minutes(now);
  return m >= toMin(c.hours.open) && m < toMin(c.hours.close);
}

/* ───────────────────────────── Sync ───────────────────────────── */
const Sync = {
  ch: "BroadcastChannel" in window ? new BroadcastChannel("vcw-canteen") : null,
  handlers: [],
  emit(type, data) { this.ch && this.ch.postMessage({ type, data }); this.handlers.forEach((h) => h({ type, data, local: true })); },
  on(fn) { this.handlers.push(fn); },
};
Sync.ch && (Sync.ch.onmessage = (e) => Sync.handlers.forEach((h) => h(e.data)));
window.addEventListener("storage", (e) => { if (e.key && e.key.startsWith("vcw.canteen.")) Sync.handlers.forEach((h) => h({ type: "storage", key: e.key })); });

/* ───────────────────────────── Store ───────────────────────────── */
const Store = {
  get(k, d) { try { const v = localStorage.getItem(KEY(k)); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { localStorage.setItem(KEY(k), JSON.stringify(v)); },

  orders() { return this.get("orders", []); },
  saveOrders(list, why = "orders", changed = list) { this.set("orders", list); Sync.emit(why); window.Remote?.saveOrders(changed); },
  order(id) { return this.orders().find((o) => o.id === id); },
  addOrders(newOnes) { const all = this.orders(); all.unshift(...newOnes); this.saveOrders(all, "order:new", newOnes); },
  setStatus(id, status, by = "staff") {
    const all = this.orders(); const o = all.find((x) => x.id === id); if (!o) return;
    o.status = status; o.history.push({ status, at: Clock.now().getTime(), by });
    if (status === "collected" && o.payment === "cash") o.paid = true;
    this.saveOrders(all, "order:status", [o]);
    return o;
  },
  /* Token numbers come from Supabase (atomic, shared by every device) when connected. */
  async nextTokenAsync(canteenId) {
    if (window.Remote?.mode === "supabase") { try { return await window.Remote.nextToken(canteenId); } catch (e) { console.warn("token rpc failed", e); } }
    return this.nextToken(canteenId);
  },
  nextToken(canteenId) {
    const t = this.get("tokens", {}); const k = todayKey() + canteenId;
    t[k] = (t[k] || 100) + 1; this.set("tokens", t); return t[k];
  },

  /* menu overrides set by admin: { itemId: { price, available } } */
  overrides() { return this.get("menuOverrides", {}); },
  setOverride(id, patch) { const o = this.overrides(); o[id] = { ...(o[id] || {}), ...patch }; this.set("menuOverrides", o); Sync.emit("menu"); window.Remote?.saveOverride(id, o[id]); },
  item(id) { const base = MENU.find((m) => m.id === id); if (!base) return null; const o = this.overrides()[id] || {}; return { ...base, price: o.price ?? base.price, available: o.available ?? true }; },
  menu(canteenId) { return MENU.filter((m) => m.canteen === canteenId).map((m) => this.item(m.id)); },

  /* One session per role, so a student, a staff member and an admin can be
     signed in side by side in the same browser (handy for demos). */
  session(role) { role = role || this.get("lastRole", null); return role ? this.get("session." + role, null) : null; },
  login(s) { this.set("session." + s.role, s); this.set("lastRole", s.role); },
  logout(role) { localStorage.removeItem(KEY("session." + role)); },

  /* cart: { canteen, items: { itemId: qty } } */
  cartKey() { return document.body?.dataset.role === "staff" ? "cart.staff" : "cart"; },
  cart() { return this.get(this.cartKey(), { canteen: null, items: {} }); },
  saveCart(c) { this.set(this.cartKey(), c); document.dispatchEvent(new CustomEvent("cart")); },

  notifications(studentId) { return this.get("notes." + studentId, []); },
  pushNote(studentId, note) { const n = this.notifications(studentId); n.unshift(note); this.set("notes." + studentId, n.slice(0, 30)); },
};

/* ───────────────────────────── Demo seed ───────────────────────────── */
function seedDemo(force = false) {
  if (!force && window.Remote?.mode === "supabase") return; // never auto-fill a real database
  if (!force && Store.get("seeded") === todayKey()) return;
  const base = Clock.now(); const day = new Date(base); day.setHours(0, 0, 0, 0);
  const at = (hhmm) => day.getTime() + toMin(hhmm) * 60000;
  const plan = [
    ["annapoorna", "breakfast", ["an-idli", 2, "an-vada", 1], "08:12", "collected"],
    ["annapoorna", "breakfast", ["an-dosa", 1, "an-coffee", 1], "08:26", "collected"],
    ["kaveri", "breakfast", ["kv-dosa", 1], "08:31", "collected"],
    ["madhuram", "breakfast", ["mb-croissant", 1, "mb-bun", 1], "08:40", "collected"],
    ["annapoorna", "lunch", ["an-meals", 1], "08:44", "placed"],
    ["annapoorna", "lunch", ["an-biryani", 2], "08:52", "placed"],
    ["kaveri", "lunch", ["kv-parotta", 1, "kv-friedrice", 1], "09:05", "placed"],
    ["madhuram", "lunch", ["mb-cake", 1], "09:11", "placed"],
    ["annapoorna", "breakfast", ["an-pongal", 1, "an-vada", 2], "09:18", "ready"],
    ["kaveri", "lunch", ["kv-noodles", 2], "09:22", "placed"],
    ["madhuram", "lunch", ["mb-puff", 2, "mb-pizza", 1], "09:36", "placed"],
    ["annapoorna", "lunch", ["an-curd", 1, "an-lemon", 1], "09:41", "placed"],
    ["annapoorna", "snacks", ["an-samosa", 1, "an-tea", 2], "09:48", "preparing"],
    ["kaveri", "snacks", ["kv-juice", 2], "09:51", "preparing"],
    ["madhuram", "snacks", ["mb-brownie", 1, "mb-coldcoffee", 1], "09:55", "placed"],
  ];
  const nowMs = base.getTime();
  const orders = [];
  const tokens = {};
  plan.forEach(([cid, cat, list, time, status], i) => {
    const created = at(time);
    if (created > nowMs && !force) return; // only seed what "has happened"
    const c = CANTEENS.find((x) => x.id === cid);
    const items = []; for (let j = 0; j < list.length; j += 2) { const it = MENU.find((m) => m.id === list[j]); items.push({ id: it.id, name: it.name, price: it.price, qty: list[j + 1], img: it.img }); }
    const total = items.reduce((s, x) => s + x.price * x.qty, 0);
    const k = todayKey() + cid; tokens[k] = (tokens[k] || 100) + 1;
    const [sid, sname] = DEMO_STUDENTS[i % DEMO_STUDENTS.length];
    const payment = cid === "kaveri" && i % 2 ? "cash" : "gpay";
    const hist = [{ status: "placed", at: created, by: "student" }];
    const idx = STATUS_FLOW.indexOf(status);
    for (let s = 1; s <= idx; s++) hist.push({ status: STATUS_FLOW[s], at: Math.min(nowMs, created + s * 9 * 60000), by: "staff" });
    orders.push({
      id: "ORD" + (created + i).toString(36).toUpperCase().slice(-7), group: null, token: c.code + "-" + tokens[k], canteen: cid, category: cat, items, total,
      payment, paid: payment === "gpay" || status === "collected", status, student: { id: sid, name: sname },
      createdAt: created, pickup: c.windows[cat].pickup, pickupAt: c.windows[cat].pickupAt, history: hist, code: String(1000 + ((created / 7) % 9000 | 0)), seeded: true,
    });
  });
  const keep = Store.orders().filter((o) => !o.seeded);
  Store.set("tokens", tokens);
  Store.saveOrders([...keep, ...orders.reverse()].sort((a, b) => b.createdAt - a.createdAt), "orders", orders);
  Store.set("seeded", todayKey());
}

/* ───────────────────────────── Chrome ─────────────────────────────
   Top bar, header and footer are drawn here so every page matches. */
const CREST = `
<svg class="crest" viewBox="0 0 64 64" aria-hidden="true">
  <defs>
    <linearGradient id="cg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8cf8b"/><stop offset=".5" stop-color="#b8892f"/><stop offset="1" stop-color="#7d5a17"/></linearGradient>
  </defs>
  <circle cx="32" cy="32" r="30" fill="#0b4a2a" stroke="url(#cg)" stroke-width="2.4"/>
  <circle cx="32" cy="32" r="24.5" fill="none" stroke="url(#cg)" stroke-width=".8" stroke-dasharray="1.5 2.2"/>
  <path d="M15 40c4 6 10 9 17 9s13-3 17-9" fill="none" stroke="url(#cg)" stroke-width="1.4"/>
  <g fill="url(#cg)">
    <path d="M18 41l-3-3 4 .5zM22 45l-3-2.4 4 .1zM46 41l3-3-4 .5zM42 45l3-2.4-4 .1z"/>
    <path d="M32 11l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" opacity=".95"/>
  </g>
  <text x="32" y="41" text-anchor="middle" font-family="Cormorant Garamond, Georgia, serif" font-weight="700" font-size="15" fill="#f5e7c0" letter-spacing=".5">VCW</text>
</svg>`;

function chrome(active = "") {
  const appRole = document.body.dataset.role; // "staff" on staff.html (same ordering app)
  const pageRole = ["student", "orders"].includes(active) ? (appRole || "student") : { staff: "staff", admin: "admin" }[active];
  const orderPage = appRole === "staff" ? "staff.html" : "student.html";
  const s = Store.session(pageRole);
  const home = s ? (s.role === "student" ? "student.html" : s.role === "staff" ? "staff.html" : "admin.html") : "login.html";
  const top = document.createElement("div");
  top.className = "topbar";
  top.innerHTML = `
    <div class="wrap topbar-in">
      <span class="topbar-note"><i class="dot-live"></i> <b id="clockText">--</b> <span id="clockMode" class="muted-on-leaf"></span></span>
      <nav class="topbar-links">
        <a href="rules.html" class="${active === "rules" ? "on" : ""}">Rules &amp; Guidelines</a><span>|</span>
        <a href="index.html#outlets">Our Canteens</a><span>|</span>
        <button class="linkish" id="clockBtn" type="button">Demo clock</button><span>|</span>
        ${s ? `<a href="${home}">${esc(s.name.split(" ")[0])} · ${s.role}</a><span>|</span><button class="linkish" id="logoutBtn" type="button">Sign out</button>` : `<a href="login.html">Login</a>`}
      </nav>
    </div>`;
  const header = document.createElement("header");
  header.className = "site-head";
  header.innerHTML = `
    <div class="wrap head-in">
      <a class="brand" href="index.html" aria-label="Home">
        ${CREST}
        <span class="brand-text">
          <span class="brand-name">Vellalar College for Women</span>
          <span class="brand-sub">Smart Canteen · Autonomous · Erode</span>
        </span>
      </a>
      <nav class="main-nav" id="mainNav">
        <a href="index.html" class="${active === "home" ? "on" : ""}">Home</a>
        <a href="${orderPage}" class="${active === "student" ? "on" : ""}">Order Food</a>
        <a href="${orderPage}#orders" class="${active === "orders" ? "on" : ""}">My Orders</a>
        <a href="rules.html" class="${active === "rules" ? "on" : ""}">Rules</a>
        ${appRole === "staff" ? "" : `<a href="staff.html">Staff</a>`}
        <a href="admin.html" class="${active === "admin" ? "on" : ""}">Admin</a>
      </nav>
      <button class="burger" id="burger" aria-label="Menu"><span></span><span></span></button>
    </div>
    <div class="progress-line" id="progressLine"></div>`;
  document.body.prepend(header);
  document.body.prepend(top);

  $("#burger").onclick = () => document.body.classList.toggle("nav-open");
  $("#logoutBtn") && ($("#logoutBtn").onclick = () => { Store.logout(s.role); location.href = "login.html?role=" + s.role; });
  $("#clockBtn").onclick = openClockDialog;
  const tick = () => {
    $("#clockText").textContent = fmtTime(Clock.now()) + " · " + fmtDate(Clock.now());
    $("#clockMode").textContent = Clock.isDemo() ? "(demo time)" : "";
  };
  tick(); setInterval(tick, 10000);
  Sync.on((e) => (e.type === "clock" || e.key === KEY("clockOffset")) && tick());

  const onScroll = () => {
    header.classList.toggle("scrolled", scrollY > 30);
    const h = document.documentElement.scrollHeight - innerHeight;
    $("#progressLine").style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`;
  };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
}

function footer() {
  const f = document.createElement("footer");
  f.className = "site-foot";
  f.innerHTML = `
    <div class="wrap foot-grid">
      <div>
        <div class="foot-brand">${CREST}<div><b>Vellalar College for Women</b><span>Smart Canteen System</span></div></div>
        <p class="foot-text">Order ahead, pay with GPay, collect at your canteen counter. Built for the three campus outlets — Annapoorna Canteen, Kaveri Kitchen and Madhuram Bakery.</p>
      </div>
      <div><h4>Students</h4><a href="student.html">Order food</a><a href="student.html#orders">My orders</a><a href="rules.html">How to use</a></div>
      <div><h4>Campus</h4><a href="staff.html">Canteen staff</a><a href="admin.html">Administration</a><a href="rules.html#discipline">Discipline policy</a></div>
      <div><h4>Timings</h4><p class="foot-text">Pre-order 8:00 – 10:00 AM<br>Lunch pickup 12:45 / 1:00 PM<br>Evening 4:00 – 5:00 PM</p></div>
    </div>
    <div class="wrap foot-bottom"><span>© ${new Date().getFullYear()} Vellalar College for Women, Erode · Smart Canteen</span><span class="foot-word" aria-hidden="true">VCW</span></div>`;
  document.body.append(f);
}

/* ───────────────────────────── Demo clock dialog ───────────────────────────── */
function openClockDialog() {
  const presets = [["", "Live time"], ["08:15", "8:15 AM · breakfast"], ["09:40", "9:40 AM · last 20 min"], ["11:30", "11:30 AM · pre-order closed"], ["12:58", "12:58 PM · lunch pickup"], ["16:20", "4:20 PM · evening"], ["18:00", "6:00 PM · closed"]];
  const m = modal(`
    <div class="modal-head"><span class="eyebrow">Testing aid</span><h3>Demo clock</h3><p class="muted">Ordering opens and closes by the time of day. Pick a time to try the rules without waiting — every open tab follows it.</p></div>
    <div class="preset-grid">${presets.map(([v, l]) => `<button class="preset ${(!v && !Clock.isDemo()) ? "on" : ""}" data-v="${v}">${l}</button>`).join("")}</div>
    <label class="field mt"><span>Or set a time</span><input type="time" id="customTime" value="${String(Clock.now().getHours()).padStart(2, "0")}:${String(Clock.now().getMinutes()).padStart(2, "0")}"></label>
    <div class="modal-actions"><button class="btn ghost" data-close>Close</button><button class="btn" id="applyTime">Use this time</button></div>`);
  $$(".preset", m).forEach((b) => (b.onclick = () => { Clock.setTo(b.dataset.v); closeModal(); toast(b.dataset.v ? "Demo clock set to " + fmtHM(b.dataset.v) : "Back to live time"); }));
  $("#applyTime", m).onclick = () => { Clock.setTo($("#customTime", m).value); closeModal(); toast("Demo clock set to " + fmtHM($("#customTime", m).value)); };
}

/* ───────────────────────────── Modal + toast ───────────────────────────── */
function modal(html, cls = "") {
  closeModal();
  const wrap = document.createElement("div");
  wrap.className = "modal-wrap";
  wrap.innerHTML = `<div class="modal-back" data-close></div><div class="modal ${cls}" role="dialog" aria-modal="true"><button class="x" data-close aria-label="Close">×</button>${html}</div>`;
  document.body.append(wrap);
  requestAnimationFrame(() => wrap.classList.add("in"));
  wrap.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeModal(); });
  document.body.classList.add("locked");
  return $(".modal", wrap);
}
function closeModal() {
  $$(".modal-wrap").forEach((w) => { w.classList.remove("in"); setTimeout(() => w.remove(), 300); });
  document.body.classList.remove("locked");
}
addEventListener("keydown", (e) => e.key === "Escape" && closeModal());

function toast(msg, kind = "") {
  let box = $("#toasts"); if (!box) { box = document.createElement("div"); box.id = "toasts"; document.body.append(box); }
  const t = document.createElement("div"); t.className = "toast " + kind; t.innerHTML = msg;
  box.append(t); requestAnimationFrame(() => t.classList.add("in"));
  setTimeout(() => { t.classList.remove("in"); setTimeout(() => t.remove(), 400); }, 3600);
}

/* ───────────────────────────── Motion ─────────────────────────────
   Small, dependency-free versions of scroll motion:
   [data-reveal] rise-in · .lines headline masks · [data-ink] word ink-in ·
   [data-count] count-up · .draw hairlines · [data-par] parallax. */
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
function motion(root = document) {
  // split headlines into masked lines (lines are separated by <br>)
  $$(".lines", root).forEach((h) => {
    if (h.dataset.split) return; h.dataset.split = 1;
    const parts = h.innerHTML.split(/<br\s*\/?>/i);
    h.innerHTML = parts.map((p, i) => `<span class="ln"><span style="--i:${i}">${p}</span></span>`).join("");
  });
  $$("[data-ink]", root).forEach((p) => {
    if (p.dataset.split) return; p.dataset.split = 1;
    p.innerHTML = p.textContent.trim().split(/\s+/).map((w) => `<span class="w">${esc(w)}</span>`).join(" ");
  });
  const io = new IntersectionObserver((ents) => ents.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add("in");
    if (e.target.dataset.count !== undefined) countUp(e.target);
    io.unobserve(e.target);
  }), { threshold: 0, rootMargin: "0px 0px -8% 0px" });
  $$("[data-reveal], .lines, .draw, [data-count], .stagger", root).forEach((el) => io.observe(el));

  const inks = $$("[data-ink]", root); const pars = $$("[data-par]", root);
  if (!inks.length && !pars.length) return;
  const frame = () => {
    inks.forEach((p) => {
      const r = p.getBoundingClientRect(); const words = p.children;
      const prog = Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.35)));
      const lit = Math.round(prog * words.length);
      for (let i = 0; i < words.length; i++) words[i].classList.toggle("lit", i < lit);
    });
    if (!reduceMotion) pars.forEach((el) => {
      const r = el.getBoundingClientRect(); const c = r.top + r.height / 2 - innerHeight / 2;
      el.style.setProperty("--py", (c * Number(el.dataset.par)).toFixed(1) + "px");
    });
  };
  addEventListener("scroll", () => requestAnimationFrame(frame), { passive: true }); frame();
}
function countUp(el) {
  const to = Number(el.dataset.count), pre = el.dataset.pre || "", suf = el.dataset.suf || "";
  if (reduceMotion) { el.textContent = pre + to.toLocaleString("en-IN") + suf; return; }
  const t0 = performance.now(), dur = 1400;
  const step = (t) => { const p = Math.min(1, (t - t0) / dur); const e = 1 - Math.pow(1 - p, 3); el.textContent = pre + Math.round(to * e).toLocaleString("en-IN") + suf; p < 1 && requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/* Food image with an elegant fallback plate if a photo is missing. */
function foodImg(name, alt = "", cls = "") {
  return `<img class="${cls}" src="img/food/${name}.jpg" alt="${esc(alt)}" loading="lazy" onerror="this.onerror=null;this.classList.add('noimg');this.src='data:image/svg+xml,'+encodeURIComponent(PLATE_SVG)">`;
}
const PLATE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#efe6cf"/><circle cx="200" cy="150" r="92" fill="#fffaf0" stroke="#d8c48f" stroke-width="3"/><circle cx="200" cy="150" r="64" fill="#f6ecd2"/><path d="M168 150h64M200 118v64" stroke="#c7a75a" stroke-width="2" opacity=".4"/></svg>`;

/* Route guards */
function requireRole(role) {
  const s = Store.session(role);
  if (!s || s.role !== role) { location.href = "login.html?role=" + role + "&next=" + encodeURIComponent(location.pathname.split("/").pop() + location.hash); return null; }
  return s;
}

/* Status pill markup */
const pill = (status) => `<span class="pill s-${status}">${STATUS[status].short}</span>`;
const canteenById = (id) => CANTEENS.find((c) => c.id === id);
const catLabel = (id) => CATEGORIES.find((c) => c.id === id)?.label || id;

/* Ornament divider */
const ORN = `<svg class="orn" viewBox="0 0 120 12" aria-hidden="true"><path d="M0 6h50M70 6h50" stroke="currentColor" stroke-width="1"/><path d="M60 1l5 5-5 5-5-5z" fill="currentColor"/><circle cx="47" cy="6" r="1.6" fill="currentColor"/><circle cx="73" cy="6" r="1.6" fill="currentColor"/></svg>`;

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => document.body.classList.add("ready"));
else document.body.classList.add("ready");

Object.assign(window, {
  $, $$, esc, rupee, rupee2, KEY, Clock, toMin, fmtTime, fmtHM, fmtDate, todayKey, ago, windowState, canteenOpen,
  Sync, Store, seedDemo, CREST, chrome, footer, openClockDialog, modal, closeModal, toast, motion, countUp,
  foodImg, PLATE_SVG, requireRole, pill, canteenById, catLabel, ORN, reduceMotion,
});
