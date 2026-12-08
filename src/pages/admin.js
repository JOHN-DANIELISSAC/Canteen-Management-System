/* ==========================================================================
   Admin: live overview · kitchen board · Breakfast / Lunch / Snacks order
   lists · reports · menu & schedule · accounts · data.
   All monitoring lives here; students and staff only order.
   ========================================================================== */
import { boot, Auth } from "../js/backend.js";
const remote = await boot();

const me = requireRole("admin");
if (me) { chrome("admin"); footer(); seedDemo(); }

const VIEWS = [
  ["overview", "Live overview", "◉"],
  ["kitchen", "Kitchen board", "▦"],
  ["breakfast", "Breakfast orders", "☀"],
  ["lunch", "Lunch orders", "◐"],
  ["snacks", "Snacks & evening", "☕"],
  ["reports", "Reports", "▤"],
  ["menu", "Menu & schedule", "✎"],
  ["accounts", "Accounts", "☺"],
  ["settings", "Data & system", "⚙"],
];
let view = (location.hash.slice(1) || "overview");
if (!VIEWS.find((v) => v[0] === view)) view = "overview";
let fCanteen = "all", fStatus = "live", fSearch = "", menuCanteen = "annapoorna", reportRange = "today";
let kCanteen = "annapoorna", kCat = "all", accList = null;
let lastIds = new Set(Store.orders().map((o) => o.id));
const flash = new Set();

const isToday = (o) => todayKey(new Date(o.createdAt)) === todayKey();
const LIVE = ["placed", "preparing", "ready"];
const CAT_COLORS = { breakfast: "#12823f", lunch: "#b48a2e", snacks: "#9a3b52" };
const CANTEEN_COLORS = { annapoorna: "#0e6b3a", kaveri: "#b48a2e", madhuram: "#9a3b52" };

function side() {
  const today = Store.orders().filter(isToday);
  const n = (cat) => today.filter((o) => o.category === cat && LIVE.includes(o.status)).length;
  $("#side").innerHTML = `<h5>Control room</h5>` + VIEWS.map(([id, label, ic]) => {
    const count = id === "overview" || id === "kitchen" ? (id === "kitchen" ? today.filter((o) => o.status === "placed").length : today.filter((o) => LIVE.includes(o.status)).length) : CATEGORIES.find((c) => c.id === id) ? n(id) : 0;
    return `<button class="${view === id ? "on" : ""}" data-v="${id}"><span style="width:18px;text-align:center;color:var(--gold-2)">${ic}</span>${label}${count ? `<span class="n">${count}</span>` : ""}</button>`;
  }).join("") + `<div class="who"><b>${esc(me.name)}</b>${esc(me.id)} · ${remote.mode === "supabase" ? "Supabase live" : "Local demo"}</div>`;
  $$("#side button").forEach((b) => (b.onclick = () => { view = b.dataset.v; location.hash = view; }));
}
addEventListener("hashchange", () => { view = location.hash.slice(1) || "overview"; render(); scrollTo({ top: 0, behavior: "smooth" }); });

function render() {
  side();
  const label = VIEWS.find((v) => v[0] === view)[1];
  $("#crumb").textContent = label;
  ({ overview, kitchen, accounts, breakfast: () => orderList("breakfast"), lunch: () => orderList("lunch"), snacks: () => orderList("snacks"), reports, menu, settings })[view]();
  $$("tr.flash").forEach((r) => setTimeout(() => r.classList.remove("flash"), 1600));
}

/* ───────────── Overview ───────────── */
function overview() {
  const today = Store.orders().filter(isToday);
  const live = today.filter((o) => LIVE.includes(o.status));
  const done = today.filter((o) => o.status === "collected");
  const revenue = today.filter((o) => o.status !== "cancelled" && o.paid).reduce((s, o) => s + o.total, 0);
  const cashDue = live.filter((o) => !o.paid).reduce((s, o) => s + o.total, 0);
  const m = Clock.minutes();
  const phase = m < 480 ? "Before service" : m < 600 ? "Pre-order window open" : m < 765 ? "Kitchens preparing lunch" : m < 840 ? "Lunch handover" : m < 960 ? "Afternoon service" : m < 1020 ? "Evening service" : "Closed for the day";

  $("#main").innerHTML = `
    <div class="kpis stagger">
      <div class="kpi dark"><span>Total live orders</span><b>${live.length}</b><small>${live.filter((o) => o.status === "placed").length} new · ${live.filter((o) => o.status === "preparing").length} preparing · ${live.filter((o) => o.status === "ready").length} ready</small><span class="live pill s-ready">Live</span></div>
      <div class="kpi"><span>Orders today</span><b>${today.length}</b><small>${done.length} completed · ${today.filter((o) => o.status === "cancelled").length} cancelled</small></div>
      <div class="kpi"><span>Collected revenue</span><b>${rupee(revenue)}</b><small>${rupee(cashDue)} cash still due</small></div>
      <div class="kpi"><span>Right now</span><b style="font-size:30px;margin-top:14px">${fmtTime(Clock.now())}</b><small>${phase}</small></div>
    </div>

    <div class="panel" data-reveal>
      <div class="panel-head"><div><h3>Live by canteen</h3><small>Open orders per food schedule</small></div><span class="chip">${phase}</span></div>
      <div class="panel-body"><div class="canteen-live">
        ${CANTEENS.map((c) => {
          const cl = live.filter((o) => o.canteen === c.id);
          const max = Math.max(1, ...CATEGORIES.map((k) => cl.filter((o) => o.category === k.id).length));
          return `<div class="cl"><div style="display:flex;justify-content:space-between;align-items:start"><div><h4>${c.name}</h4><small>${c.paymentNote}</small></div><span class="oc-token" style="font-size:38px">${cl.length}</span></div>
            <div class="cl-bars">${CATEGORIES.map((k, i) => { const n = cl.filter((o) => o.category === k.id).length; return `<div class="cl-bar ${["b", "l", "s"][i]}"><span>${k.label}</span><span class="track-b"><i style="width:${(n / max) * 100}%"></i></span><b>${n}</b></div>`; }).join("")}</div></div>`;
        }).join("")}
      </div></div>
    </div>

    <div class="panel" data-reveal>
      <div class="panel-head"><div><h3>Live order feed</h3><small>Newest first · updates instantly</small></div>
        <div class="tools"><a class="btn ghost sm" href="#breakfast">Breakfast</a><a class="btn ghost sm" href="#lunch">Lunch</a><a class="btn ghost sm" href="#snacks">Snacks</a></div></div>
      ${table(live.sort((a, b) => b.createdAt - a.createdAt).slice(0, 12), true)}
    </div>`;
  wireActions(); $("#main .kpis").classList.add("in"); motion($("#main"));
}

/* ───────────── Category lists ───────────── */
function orderList(cat) {
  const all = Store.orders().filter((o) => isToday(o) && o.category === cat);
  let list = all.filter((o) => fCanteen === "all" || o.canteen === fCanteen);
  if (fStatus === "live") list = list.filter((o) => LIVE.includes(o.status));
  else if (fStatus !== "all") list = list.filter((o) => o.status === fStatus);
  if (fSearch) { const q = fSearch.toLowerCase(); list = list.filter((o) => [o.token, o.student.id, o.student.name, isStaffOrder(o) ? "staff" : "student", ...o.items.map((i) => i.name)].join(" ").toLowerCase().includes(q)); }
  list.sort((a, b) => a.createdAt - b.createdAt);

  // kitchen summary: quantities to prepare
  const pending = all.filter((o) => ["placed", "preparing"].includes(o.status) && (fCanteen === "all" || o.canteen === fCanteen));
  const qty = {}; pending.forEach((o) => o.items.forEach((i) => (qty[i.name] = (qty[i.name] || 0) + i.qty)));
  const cats = { breakfast: "Breakfast · order & serve 8:00 – 10:00 AM", lunch: "Lunch · pre-order 8:00 – 10:00 AM · ready 12:45 PM (Bakery) / 1:00 PM", snacks: "Snacks anytime 8 AM – 5 PM · Evening 4:00 – 5:00 PM" };

  $("#main").innerHTML = `
    <div class="panel" data-reveal>
      <div class="panel-head"><div><h3>${catLabel(cat)} order list</h3><small>${cats[cat]}</small></div>
        <div class="tools">
          <select id="fC"><option value="all">All canteens</option>${CANTEENS.map((c) => `<option value="${c.id}" ${fCanteen === c.id ? "selected" : ""}>${c.name}</option>`).join("")}</select>
          <select id="fS">${[["live", "Live (open)"], ["all", "All today"], ...Object.entries(STATUS).map(([k, v]) => [k, v.label])].map(([k, l]) => `<option value="${k}" ${fStatus === k ? "selected" : ""}>${l}</option>`).join("")}</select>
          <input id="fQ" placeholder="Search token, student, dish" value="${esc(fSearch)}">
        </div>
      </div>
      <div class="panel-body" style="padding-bottom:6px">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><b style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);margin-right:6px">To prepare</b>
          ${Object.keys(qty).length ? Object.entries(qty).sort((a, b) => b[1] - a[1]).map(([n, q]) => `<span class="chip gold">${esc(n)} <b>× ${q}</b></span>`).join("") : `<span class="muted" style="font-size:13.5px">Nothing pending</span>`}
        </div>
      </div>
      ${table(list)}
    </div>`;
  $("#fC").onchange = (e) => { fCanteen = e.target.value; render(); };
  $("#fS").onchange = (e) => { fStatus = e.target.value; render(); };
  $("#fQ").oninput = (e) => { fSearch = e.target.value; clearTimeout(window._qt); window._qt = setTimeout(() => { render(); const q = $("#fQ"); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 250); };
  wireActions(); motion($("#main"));
}

const isStaffOrder = (o) => (o.role || o.student.role) === "staff";
const who = (o) => (isStaffOrder(o) ? ` <span class="staff-tag">Staff</span>` : "");
const cancelledBy = (o) => { const h = [...o.history].reverse().find((x) => x.status === "cancelled"); return h ? h.by : ""; };

/* ───────────── Kitchen board (moved here from the staff page) ───────────── */
function kitchen() {
  const c = canteenById(kCanteen);
  const all = Store.orders().filter((o) => o.canteen === kCanteen && isToday(o));
  const list = all.filter((o) => kCat === "all" || o.category === kCat);
  const count = (k) => all.filter((o) => o.category === k && LIVE.includes(o.status)).length;
  const live = all.filter((o) => LIVE.includes(o.status));
  const done = all.filter((o) => o.status === "collected");
  const cashDue = live.filter((o) => !o.paid).reduce((s, o) => s + o.total, 0);
  const lunchQty = all.filter((o) => o.category === "lunch" && o.status !== "cancelled").reduce((s, o) => s + o.items.reduce((a, i) => a + i.qty, 0), 0);
  const cols = [["placed", "New orders"], ["preparing", "Preparing"], ["ready", "Ready for pickup"], ["collected", "Collected"]];
  $("#main").innerHTML = `
    <div class="panel-head" style="padding:0 0 18px;border:0;flex-wrap:wrap;gap:12px">
      <div><h3 class="h3" style="color:var(--deep)">${esc(c.name)}</h3><small>New → Preparing → Ready → Collected. Hand-over needs the customer’s 4-digit pickup code.</small></div>
      <div class="tools">
        <select id="kC">${CANTEENS.map((x) => `<option value="${x.id}" ${x.id === kCanteen ? "selected" : ""}>${x.name}</option>`).join("")}</select>
        <div class="seg">${[["all", "All"], ...CATEGORIES.map((k) => [k.id, k.label])].map(([k, l]) => `<button data-kc="${k}" class="${kCat === k ? "on" : ""}">${l}${k !== "all" ? ` <span class="n">${count(k)}</span>` : ""}</button>`).join("")}</div>
      </div>
    </div>
    <div class="kpis stagger">
      <div class="kpi dark"><span>Live orders</span><b>${live.length}</b><small>${live.filter((o) => o.status === "placed").length} new · ${live.filter((o) => o.status === "ready").length} awaiting pickup</small><span class="live pill s-ready">Live</span></div>
      <div class="kpi"><span>Lunch to prepare</span><b>${lunchQty}</b><small>plates · ready by ${c.windows.lunch.pickup.split("·")[0]}</small></div>
      <div class="kpi"><span>Collected today</span><b>${done.length}</b><small>${rupee(done.reduce((s, o) => s + o.total, 0))} served</small></div>
      <div class="kpi"><span>${c.payments.includes("cash") ? "Cash to collect" : "Payments"}</span><b>${c.payments.includes("cash") ? rupee(cashDue) : "GPay"}</b><small>${c.payments.includes("cash") ? "from pending cash orders" : "All orders prepaid"}</small></div>
    </div>
    <div class="board">${cols.map(([st, label]) => {
      const items = list.filter((o) => o.status === st).sort((a, b) => (st === "collected" ? b.createdAt - a.createdAt : a.createdAt - b.createdAt));
      return `<div class="col"><div class="col-head"><b>${pill(st).replace(STATUS[st].short, label)}</b><span class="count">${items.length}</span></div>
        ${items.slice(0, st === "collected" ? 8 : 50).map(ticket).join("") || `<p class="muted center" style="font-size:13px;padding:20px 0">Nothing here</p>`}</div>`;
    }).join("")}</div>`;
  $("#kC").onchange = (e) => { kCanteen = e.target.value; render(); };
  $$("[data-kc]").forEach((b) => (b.onclick = () => { kCat = b.dataset.kc; render(); }));
  $$("[data-kact]").forEach((b) => (b.onclick = () => kitchenAct(b.dataset.id, b.dataset.kact)));
  $("#main .kpis").classList.add("in");
}
function ticket(o) {
  const next = { placed: ["preparing", "Start preparing"], preparing: ["ready", "Mark ready"], ready: ["collected", "Hand over"] }[o.status];
  return `<div class="ticket ${flash.has(o.id) ? "fresh" : ""}">
    <div class="ticket-top"><div><div class="tk">${o.token}</div><small>${esc(o.student.name)}${who(o)} · ${esc(o.student.id)}</small></div>
      <div style="text-align:right"><span class="chip ${o.category === "lunch" ? "gold" : o.category === "snacks" ? "" : "green"}">${catLabel(o.category)}</span><br><small>${fmtTime(o.createdAt)}</small></div></div>
    <ul>${o.items.map((i) => `<li><span>${esc(i.name)}</span><b>× ${i.qty}</b></li>`).join("")}</ul>
    <div class="ticket-foot"><small>${o.payment === "cash" ? (o.paid ? "Cash · paid" : `<b style="color:var(--amber)">Collect ${rupee(o.total)} cash</b>`) : `GPay · ${rupee(o.total)}`}<br>Pickup ${isStaffOrder(o) ? "ASAP" : o.pickup.split("·")[0]}</small>
      <span class="act">${o.status === "placed" ? `<button data-kact="cancelled" data-id="${o.id}" title="Cancel">✕</button>` : ""}${next ? `<button class="go" data-kact="${next[0]}" data-id="${o.id}">${next[1]}</button>` : ""}</span></div>
  </div>`;
}
function kitchenAct(id, status) {
  const o = Store.order(id);
  if (status === "cancelled") {
    const m = modal(`<div class="modal-head"><span class="eyebrow">Cancel order</span><h3>Cancel ${o.token}?</h3><p class="muted">${esc(o.student.name)} is notified immediately${o.paid ? " and the GPay amount is marked for refund" : ""}.</p></div>
      <div class="modal-actions"><button class="btn ghost" data-close>Keep order</button><button class="btn dark" id="yes">Cancel order</button></div>`);
    $("#yes", m).onclick = () => { Store.setStatus(id, "cancelled", "admin"); closeModal(); toast(`${o.token} cancelled`, "warn"); };
    return;
  }
  if (status === "collected") {
    const m = modal(`<div class="modal-head"><span class="eyebrow">Hand over · ${o.token}</span><h3>Verify pickup code</h3><p class="muted">Ask ${esc(o.student.name)} for the 4-digit code shown in their My Orders page.${!o.paid ? ` Collect <b>${rupee(o.total)}</b> in cash.` : ""}</p></div>
      <label class="field"><span>Pickup code</span><input id="code" inputmode="numeric" maxlength="4" placeholder="••••" style="font-size:28px;letter-spacing:.4em;text-align:center"></label>
      <div class="form-error mt" id="cerr"></div>
      <div class="modal-actions"><button class="btn ghost" data-close>Back</button><button class="btn" id="ok">Confirm hand-over</button></div>`);
    setTimeout(() => $("#code", m).focus(), 100);
    $("#ok", m).onclick = () => {
      if ($("#code", m).value.trim() !== o.code) return ($("#cerr", m).textContent = "Code doesn’t match. Check the customer’s screen.");
      Store.setStatus(id, "collected", "admin"); closeModal(); toast(`<b>${o.token}</b> handed over — added to reports`, "good");
    };
    $("#code", m).onkeydown = (e) => e.key === "Enter" && $("#ok", m).click();
    return;
  }
  Store.setStatus(id, status, "admin");
  toast(status === "ready" ? `<b>${o.token}</b> marked ready — customer notified` : `${o.token} → ${STATUS[status].label}`, status === "ready" ? "good" : "");
}
function chime() { try { const a = new (window.AudioContext || window.webkitAudioContext)(); [660, 880].forEach((f, i) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(.0001, a.currentTime + i * .18); g.gain.exponentialRampToValueAtTime(.15, a.currentTime + i * .18 + .02); g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + i * .18 + .35); o.start(a.currentTime + i * .18); o.stop(a.currentTime + i * .18 + .4); }); } catch {} }

/* ───────────── Accounts ───────────── */
function accounts() {
  if (!accList) {
    $("#main").innerHTML = `
      <div class="panel" data-reveal style="max-width:520px"><div class="panel-head"><div><h3>Registered accounts</h3><small>Students and staff who created an account. Mobile numbers are private — confirm your admin password to view.</small></div></div>
        <div class="panel-body"><form class="form-grid" id="accForm">
          <label class="field"><span>Admin password</span><input id="accPw" type="password" required autocomplete="current-password" placeholder="••••••••"></label>
          <div class="form-error" id="accErr"></div>
          <button class="btn" type="submit" id="accBtn">Show accounts <span class="arr">→</span></button>
        </form></div></div>`;
    $("#accForm").onsubmit = async (e) => {
      e.preventDefault(); $("#accBtn").disabled = true; $("#accErr").textContent = "";
      try { accList = await Auth.listAccounts(me.id, $("#accPw").value); render(); }
      catch (err) { $("#accErr").textContent = err.message; $("#accBtn").disabled = false; }
    };
    motion($("#main")); return;
  }
  const n = (r) => accList.filter((a) => a.role === r).length;
  $("#main").innerHTML = `
    <div class="kpis stagger">
      <div class="kpi dark"><span>Total accounts</span><b>${accList.length}</b><small>registered users</small></div>
      <div class="kpi"><span>Students</span><b>${n("student")}</b><small>order 8 – 10 AM</small></div>
      <div class="kpi"><span>Staff</span><b>${n("staff")}</b><small>order anytime</small></div>
      <div class="kpi"><span>Admins</span><b>${n("admin")}</b><small>control room</small></div>
    </div>
    <div class="panel" data-reveal><div class="panel-head"><div><h3>All accounts</h3><small>Newest first</small></div><div class="tools"><button class="btn ghost sm" id="accRefresh">Hide again</button></div></div>
      ${accList.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>ID</th><th>Name</th><th>Role</th><th>Mobile</th><th>Department</th><th>Joined</th></tr></thead><tbody>
        ${accList.map((a) => `<tr><td class="tk">${esc(a.id)}</td><td><b>${esc(a.name)}</b></td><td>${a.role === "staff" ? `<span class="staff-tag">Staff</span>` : a.role === "admin" ? `<span class="chip">Admin</span>` : "Student"}</td>
          <td>+91 ${esc(a.mobile)}</td><td>${esc(a.department || "—")}</td><td>${a.created_at ? new Date(a.created_at).toLocaleDateString("en-IN") : ""}</td></tr>`).join("")}
      </tbody></table></div>` : `<div class="panel-body"><p class="muted">No accounts yet.</p></div>`}
    </div>`;
  $("#accRefresh").onclick = () => { accList = null; render(); };
  $("#main .kpis").classList.add("in"); motion($("#main"));
}

function table(list, compact = false) {
  if (!list.length) return `<div class="panel-body"><div class="empty" style="padding:40px"><h3 style="font-size:26px">No orders here</h3><p class="muted" style="margin:0">New orders appear the moment students place them.</p></div></div>`;
  return `<div class="table-wrap"><table class="tbl"><thead><tr><th>Token</th><th>Canteen</th>${compact ? "<th>Type</th>" : ""}<th>Ordered by</th><th>Items</th><th>Placed</th><th>Pickup</th><th>Payment</th><th class="num">Amount</th><th>Status</th><th>Action</th></tr></thead><tbody>
    ${list.map((o) => {
      const next = { placed: ["preparing", "Prepare"], preparing: ["ready", "Ready"], ready: ["collected", "Done ✓"] }[o.status];
      return `<tr class="${flash.has(o.id) ? "flash" : ""}"><td class="tk">${o.token}</td><td>${canteenById(o.canteen).name.split(" ")[0]}</td>${compact ? `<td>${catLabel(o.category)}</td>` : ""}
        <td><b>${esc(o.student.name)}</b>${who(o)}<br><small class="muted">${esc(o.student.id)}</small></td>
        <td class="items">${o.items.map((i) => `${i.qty}× ${esc(i.name)}`).join(", ")}</td>
        <td>${fmtTime(o.createdAt)}</td><td>${o.pickup.split("·")[0]}</td>
        <td>${o.payment === "gpay" ? "GPay" : "Cash"}<br><small class="${o.paid ? "muted" : ""}" style="${o.paid ? "" : "color:var(--amber);font-weight:700"}">${o.paid ? "Paid" : "Due"}</small></td>
        <td class="num">${rupee(o.total)}</td><td>${pill(o.status)}</td>
        <td><span class="act">${next ? `<button class="go" data-act="${next[0]}" data-id="${o.id}">${next[1]}</button>` : ""}${o.status === "placed" ? `<button data-act="cancelled" data-id="${o.id}">Cancel</button>` : ""}</span></td></tr>`;
    }).join("")}</tbody></table></div>`;
}
function wireActions() {
  $$("[data-act]").forEach((b) => (b.onclick = () => {
    const o = Store.order(b.dataset.id); const s = b.dataset.act;
    if (s === "cancelled" && !confirm(`Cancel ${o.token}? ${o.student.name} will be notified.`)) return;
    Store.setStatus(o.id, s, "admin");
    toast(s === "collected" ? `<b>${o.token}</b> completed — added to reports` : `${o.token} → ${STATUS[s].label}`, s === "collected" || s === "ready" ? "good" : "");
  }));
}

/* ───────────── Reports ───────────── */
function reports() {
  const now = Clock.now(); const start = new Date(now); start.setHours(0, 0, 0, 0);
  const from = reportRange === "today" ? start.getTime() : start.getTime() - (reportRange === "week" ? 6 : 29) * 864e5;
  const all = Store.orders().filter((o) => o.createdAt >= from);
  const done = all.filter((o) => o.status === "collected");
  const rev = done.reduce((s, o) => s + o.total, 0);
  const byCanteen = CANTEENS.map((c) => ({ c, v: done.filter((o) => o.canteen === c.id).reduce((s, o) => s + o.total, 0), n: done.filter((o) => o.canteen === c.id).length }));
  const maxC = Math.max(1, ...byCanteen.map((x) => x.v));
  const byCat = CATEGORIES.map((k) => ({ k, v: done.filter((o) => o.category === k.id).reduce((s, o) => s + o.total, 0) }));
  let acc = 0; const stops = byCat.map((x) => { const a = acc; acc += rev ? (x.v / rev) * 100 : 0; return `${CAT_COLORS[x.k.id]} ${a}% ${acc}%`; });
  const items = {}; done.forEach((o) => o.items.forEach((i) => { items[i.id] = items[i.id] || { ...i, q: 0, v: 0 }; items[i.id].q += i.qty; items[i.id].v += i.qty * i.price; }));
  const top = Object.values(items).sort((a, b) => b.q - a.q).slice(0, 6); const maxQ = Math.max(1, ...top.map((t) => t.q));
  const cancelled = all.filter((o) => o.status === "cancelled").length;
  const avg = done.length ? rev / done.length : 0;

  $("#main").innerHTML = `
    <div class="panel-head" style="padding:0 0 18px;border:0"><div><h3 class="h3" style="color:var(--deep)">Sales &amp; completed orders</h3><small>Every order marked done (collected) lands here.</small></div>
      <div class="tools"><div class="seg">${[["today", "Today"], ["week", "7 days"], ["month", "30 days"]].map(([k, l]) => `<button data-r="${k}" class="${reportRange === k ? "on" : ""}">${l}</button>`).join("")}</div>
      <button class="btn gold sm" id="csv">Export CSV ↓</button><button class="btn ghost sm" onclick="print()">Print</button></div></div>
    <div class="kpis stagger">
      <div class="kpi dark"><span>Revenue</span><b>${rupee(rev)}</b><small>from ${done.length} completed orders</small></div>
      <div class="kpi"><span>Average order</span><b>${rupee(Math.round(avg))}</b><small>per token</small></div>
      <div class="kpi"><span>Completion rate</span><b>${all.length ? Math.round((done.length / all.length) * 100) : 0}%</b><small>${all.length} placed in total</small></div>
      <div class="kpi"><span>Cancelled</span><b>${cancelled}</b><small>refunds to process</small></div>
    </div>
    <div class="grid-2">
      <div class="panel" data-reveal><div class="panel-head"><h3>Revenue by canteen</h3></div><div class="panel-body">
        <div class="chart-bars">${byCanteen.map((x) => `<div class="cb"><i style="height:${Math.max(3, (x.v / maxC) * 88)}%"><b>${rupee(x.v)}</b></i></div>`).join("")}</div>
        <div class="cb-labels">${byCanteen.map((x) => `<span>${x.c.name.split(" ")[0]}<br><small class="muted">${x.n} orders</small></span>`).join("")}</div>
      </div></div>
      <div class="panel" data-reveal style="--d:120"><div class="panel-head"><h3>By food schedule</h3></div><div class="panel-body">
        <div class="donut-wrap"><div class="donut" style="background:${rev ? `conic-gradient(${stops.join(",")})` : "var(--rule-2)"}"><div class="donut-center"><div><b>${done.length}</b><small>orders</small></div></div></div>
        <div class="legend" style="flex:1">${byCat.map((x) => `<div><i style="background:${CAT_COLORS[x.k.id]}"></i>${x.k.label}<b>${rupee(x.v)}</b></div>`).join("")}</div></div>
      </div></div>
    </div>
    <div class="grid-2">
      <div class="panel" data-reveal><div class="panel-head"><h3>Top dishes</h3></div><div class="panel-body"><div class="top-items">
        ${top.length ? top.map((t) => `<div class="ti">${foodImg(t.img, t.name)}<div><b style="font-size:14px">${esc(t.name)}</b><div class="bar"><i style="width:${(t.q / maxQ) * 100}%"></i></div></div><b>${t.q} <small class="muted">sold</small></b></div>`).join("") : `<p class="muted">No completed orders yet.</p>`}
      </div></div></div>
      <div class="panel" data-reveal style="--d:120"><div class="panel-head"><h3>Payment split</h3></div><div class="panel-body">
        ${(() => { const g = done.filter((o) => o.payment === "gpay").reduce((s, o) => s + o.total, 0); const c = rev - g; return `<div class="legend"><div><i style="background:#4285F4"></i>GPay / UPI<b>${rupee(g)}</b></div><div><i style="background:#1f7a45"></i>Cash at pickup (Kaveri)<b>${rupee(c)}</b></div></div>
        <div class="cl-bar" style="grid-template-columns:1fr;margin-top:18px"><span class="track-b" style="height:12px;display:flex"><i style="width:${rev ? (g / rev) * 100 : 0}%;background:#4285F4;border-radius:0"></i><i style="width:${rev ? (c / rev) * 100 : 0}%;background:#1f7a45;border-radius:0"></i></span></div>`; })()}
      </div></div>
    </div>
    <div class="panel" data-reveal><div class="panel-head"><div><h3>Completed orders</h3><small>${done.length} records</small></div></div>${table(done.sort((a, b) => b.createdAt - a.createdAt), true)}</div>`;
  $$("[data-r]").forEach((b) => (b.onclick = () => { reportRange = b.dataset.r; render(); }));
  $("#csv").onclick = () => {
    const rows = [["Token", "Date", "Time", "Canteen", "Category", "ID", "Name", "Role", "Items", "Payment", "Amount", "Status"]]
      .concat(all.map((o) => [o.token, new Date(o.createdAt).toLocaleDateString("en-IN"), fmtTime(o.createdAt), canteenById(o.canteen).name, catLabel(o.category), o.student.id, o.student.name, o.items.map((i) => `${i.qty}x ${i.name}`).join("; "), o.payment, o.total, STATUS[o.status].label]));
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = `vcw-canteen-report-${todayKey()}-${reportRange}.csv`; a.click();
  };
  $("#main .kpis").classList.add("in"); motion($("#main"));
}

/* ───────────── Menu & schedule ───────────── */
function menu() {
  const c = canteenById(menuCanteen);
  const items = Store.menu(menuCanteen);
  $("#main").innerHTML = `
    <div class="panel" data-reveal>
      <div class="panel-head"><div><h3>Food schedule</h3><small>Timings for each outlet (from the canteen blueprint)</small></div></div>
      <div class="table-wrap"><table class="tbl"><thead><tr><th>Activity</th>${CANTEENS.map((x) => `<th>${x.name}</th>`).join("")}</tr></thead><tbody>
        <tr><td><b>Start / order time</b></td>${CANTEENS.map(() => `<td>8:00 – 10:00 AM</td>`).join("")}</tr>
        <tr><td><b>Food / cake received</b></td>${CANTEENS.map((x) => `<td>${x.windows.lunch.pickup}</td>`).join("")}</tr>
        <tr><td><b>Evening time</b></td>${CANTEENS.map((x) => `<td>${x.evening}</td>`).join("")}</tr>
        <tr><td><b>Snacks</b></td>${CANTEENS.map((x) => `<td>${x.snacksNote}</td>`).join("")}</tr>
        <tr><td><b>Payment method</b></td>${CANTEENS.map((x) => `<td>${x.paymentNote}</td>`).join("")}</tr>
      </tbody></table></div>
    </div>
    <div class="panel" data-reveal>
      <div class="panel-head"><div><h3>Menu · ${c.name}</h3><small>Change prices or mark dishes sold out — students see it instantly.</small></div>
        <div class="seg">${CANTEENS.map((x) => `<button data-mc="${x.id}" class="${x.id === menuCanteen ? "on" : ""}">${x.name.split(" ")[0]}</button>`).join("")}</div></div>
      <div class="table-wrap"><table class="tbl"><thead><tr><th></th><th>Dish</th><th>Category</th><th>Price (₹)</th><th>Available</th></tr></thead><tbody>
        ${CATEGORIES.map((k) => items.filter((i) => i.cat === k.id).map((i) => `<tr><td>${foodImg(i.img, i.name, "mini-thumb")}</td><td><b>${esc(i.name)}</b><br><small class="muted">${esc(i.desc)}</small></td><td>${k.label}</td>
          <td><input class="price-in" type="number" min="1" step="1" value="${i.price}" data-price="${i.id}"></td>
          <td><label class="switch"><input type="checkbox" data-avail="${i.id}" ${i.available ? "checked" : ""}><span></span></label></td></tr>`).join("")).join("")}
      </tbody></table></div>
    </div>`;
  $$("[data-mc]").forEach((b) => (b.onclick = () => { menuCanteen = b.dataset.mc; render(); }));
  $$("[data-price]").forEach((inp) => (inp.onchange = () => { const v = Math.max(1, Math.round(Number(inp.value) || 1)); inp.value = v; Store.setOverride(inp.dataset.price, { price: v }); toast(`Price updated to ${rupee(v)}`); }));
  $$("[data-avail]").forEach((inp) => (inp.onchange = () => { Store.setOverride(inp.dataset.avail, { available: inp.checked }); toast(inp.checked ? "Back on the menu" : "Marked sold out", inp.checked ? "good" : "warn"); }));
  motion($("#main"));
}

/* ───────────── Data & system ───────────── */
function settings() {
  const st = remote.mode === "supabase"
    ? `<span class="chip green">● Connected to Supabase</span><p class="muted mt">Orders, tokens and menu changes are saved to your Supabase project and pushed live to every device.</p>`
    : remote.configured
      ? `<span class="chip red">Supabase keys found, but it couldn’t connect</span><p class="muted mt">Reason: ${esc(remote.error || "unknown")}.<br>Run <b>supabase/schema.sql</b> in the Supabase SQL editor, then reload. Until then the app runs in local demo mode (this browser only).</p>`
      : `<span class="chip">Local demo mode</span><p class="muted mt">No Supabase keys set. Add them to <b>.env</b> to share orders between devices.</p>`;
  $("#main").innerHTML = `
    <div class="panel" data-reveal><div class="panel-head"><h3>Backend status</h3></div><div class="panel-body">${st}</div></div>
    <div class="panel" data-reveal><div class="panel-head"><div><h3>Demo data</h3><small>Useful for presentations and testing</small></div></div><div class="panel-body">
      <p class="muted" style="margin-top:0">Loads 15 sample orders for today across the three canteens (breakfast, lunch and snacks in different stages).</p>
      <div class="tools"><button class="btn sm" id="seed">Load demo orders</button><button class="btn ghost sm" id="clock">Open demo clock</button>
      ${remote.mode === "local" ? `<button class="btn ghost sm" id="wipe">Clear all local orders</button>` : ""}</div>
    </div></div>`;
  $("#seed").onclick = () => { seedDemo(true); toast("Demo orders loaded", "good"); render(); };
  $("#clock").onclick = openClockDialog;
  $("#wipe") && ($("#wipe").onclick = () => { if (confirm("Remove every order stored in this browser?")) { Store.saveOrders([], "orders", []); Store.set("tokens", {}); toast("Local orders cleared"); render(); } });
  motion($("#main"));
}

/* live refresh */
Sync.on(() => {
  const ids = Store.orders().map((o) => o.id);
  const added = ids.filter((id) => !lastIds.has(id));
  if (added.length && lastIds.size) { added.forEach((id) => { flash.add(id); setTimeout(() => flash.delete(id), 3000); }); toast(`🔔 ${added.length} new order${added.length > 1 ? "s" : ""}`, "good"); if (view === "kitchen") chime(); }
  lastIds = new Set(ids);
  if (document.activeElement?.matches("input.price-in, #fQ, #accPw, #code") || $(".modal-wrap.in")) return; // don't disturb typing
  render();
});
if (me) { render(); motion(); }
