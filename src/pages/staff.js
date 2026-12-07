import { boot } from "../js/backend.js";
await boot();

const me = requireRole("staff");
if (me) { chrome("staff"); footer(); seedDemo(); }
let cid = me?.canteen || "annapoorna";
let cat = "all";
const fresh = new Set();

$("#canteenSel").innerHTML = CANTEENS.map((c) => `<option value="${c.id}" ${c.id === cid ? "selected" : ""}>${c.name}</option>`).join("");
$("#canteenSel").onchange = (e) => { cid = e.target.value; me.canteen = cid; Store.login(me); draw(); };

function draw() {
  const c = canteenById(cid);
  $("#crumbName").textContent = c.name;
  const today = todayKey();
  const all = Store.orders().filter((o) => o.canteen === cid && todayKey(new Date(o.createdAt)) === today);
  const list = all.filter((o) => cat === "all" || o.category === cat);
  const count = (k) => all.filter((o) => o.category === k && !["collected", "cancelled"].includes(o.status)).length;
  $("#catSeg").innerHTML = [["all", "All"], ...CATEGORIES.map((k) => [k.id, k.label])].map(([k, l]) => `<button data-c="${k}" class="${cat === k ? "on" : ""}">${l}${k !== "all" ? ` <span class="n">${count(k)}</span>` : ""}</button>`).join("");
  $$("#catSeg button").forEach((b) => (b.onclick = () => { cat = b.dataset.c; draw(); }));

  const live = all.filter((o) => ["placed", "preparing", "ready"].includes(o.status));
  const done = all.filter((o) => o.status === "collected");
  const cashDue = live.filter((o) => !o.paid).reduce((s, o) => s + o.total, 0);
  const lunchQty = all.filter((o) => o.category === "lunch" && o.status !== "cancelled").reduce((s, o) => s + o.items.reduce((a, i) => a + i.qty, 0), 0);
  $("#kpis").innerHTML = `
    <div class="kpi dark"><span>Live orders</span><b>${live.length}</b><small>${live.filter((o) => o.status === "placed").length} new · ${live.filter((o) => o.status === "ready").length} awaiting pickup</small><span class="live pill s-ready">Live</span></div>
    <div class="kpi"><span>Lunch to prepare</span><b>${lunchQty}</b><small>plates · ready by ${c.windows.lunch.pickup.split("·")[0]}</small></div>
    <div class="kpi"><span>Collected today</span><b>${done.length}</b><small>${rupee(done.reduce((s, o) => s + o.total, 0))} served</small></div>
    <div class="kpi"><span>${c.payments.includes("cash") ? "Cash to collect" : "Payments"}</span><b>${c.payments.includes("cash") ? rupee(cashDue) : "GPay"}</b><small>${c.payments.includes("cash") ? "from pending cash orders" : "All orders prepaid"}</small></div>`;
  $("#kpis").classList.add("in");

  const cols = [["placed", "New orders"], ["preparing", "Preparing"], ["ready", "Ready for pickup"], ["collected", "Collected"]];
  $("#board").innerHTML = cols.map(([s, label]) => {
    const items = list.filter((o) => o.status === s).sort((a, b) => s === "collected" ? b.createdAt - a.createdAt : a.createdAt - b.createdAt);
    return `<div class="col"><div class="col-head"><b>${pill(s).replace(STATUS[s].short, label)}</b><span class="count">${items.length}</span></div>
      ${items.slice(0, s === "collected" ? 8 : 50).map(ticket).join("") || `<p class="muted center" style="font-size:13px;padding:20px 0">Nothing here</p>`}</div>`;
  }).join("");
  $$("[data-act]").forEach((b) => (b.onclick = () => act(b.dataset.id, b.dataset.act)));
}

function ticket(o) {
  const next = { placed: ["preparing", "Start preparing"], preparing: ["ready", "Mark ready"], ready: ["collected", "Hand over"] }[o.status];
  return `<div class="ticket ${fresh.has(o.id) ? "fresh" : ""}">
    <div class="ticket-top"><div><div class="tk">${o.token}</div><small>${esc(o.student.name)} · ${o.student.id}</small></div>
      <div style="text-align:right"><span class="chip ${o.category === "lunch" ? "gold" : o.category === "snacks" ? "" : "green"}">${catLabel(o.category)}</span><br><small>${fmtTime(o.createdAt)}</small></div></div>
    <ul>${o.items.map((i) => `<li><span>${esc(i.name)}</span><b>× ${i.qty}</b></li>`).join("")}</ul>
    <div class="ticket-foot"><small>${o.payment === "cash" ? (o.paid ? "Cash · paid" : `<b style="color:var(--amber)">Collect ${rupee(o.total)} cash</b>`) : `GPay · ${rupee(o.total)}`}<br>Pickup ${o.pickup.split("·")[0]}</small>
      <span class="act">${o.status === "placed" ? `<button data-act="cancelled" data-id="${o.id}" title="Cancel">✕</button>` : ""}${next ? `<button class="go" data-act="${next[0]}" data-id="${o.id}">${next[1]}</button>` : ""}</span></div>
  </div>`;
}

function act(id, status) {
  const o = Store.order(id);
  if (status === "cancelled") {
    const m = modal(`<div class="modal-head"><span class="eyebrow">Cancel order</span><h3>Cancel ${o.token}?</h3><p class="muted">The student is notified immediately${o.paid ? " and the GPay amount is marked for refund" : ""}.</p></div>
      <div class="modal-actions"><button class="btn ghost" data-close>Keep order</button><button class="btn dark" id="yes">Cancel order</button></div>`);
    $("#yes", m).onclick = () => { Store.setStatus(id, "cancelled", "staff"); closeModal(); toast(`${o.token} cancelled`, "warn"); };
    return;
  }
  if (status === "collected") {
    const m = modal(`<div class="modal-head"><span class="eyebrow">Hand over · ${o.token}</span><h3>Verify pickup code</h3><p class="muted">Ask ${esc(o.student.name)} for the 4-digit code shown in their My Orders page.${!o.paid ? ` Collect <b>${rupee(o.total)}</b> in cash.` : ""}</p></div>
      <label class="field"><span>Pickup code</span><input id="code" inputmode="numeric" maxlength="4" placeholder="••••" style="font-size:28px;letter-spacing:.4em;text-align:center"></label>
      <div class="form-error mt" id="cerr"></div>
      <div class="modal-actions"><button class="btn ghost" data-close>Back</button><button class="btn" id="ok">Confirm hand-over</button></div>`);
    setTimeout(() => $("#code", m).focus(), 100);
    $("#ok", m).onclick = () => {
      if ($("#code", m).value.trim() !== o.code) return ($("#cerr", m).textContent = "Code doesn’t match. Check the student’s screen.");
      Store.setStatus(id, "collected", "staff"); closeModal(); toast(`<b>${o.token}</b> handed over`, "good");
    };
    $("#code", m).onkeydown = (e) => e.key === "Enter" && $("#ok", m).click();
    return;
  }
  Store.setStatus(id, status, "staff");
  toast(status === "ready" ? `<b>${o.token}</b> marked ready — student notified` : `${o.token} → ${STATUS[status].label}`, status === "ready" ? "good" : "");
}

// chime + highlight for new orders from other tabs
let seen = new Set(Store.orders().map((o) => o.id));
function chime() { try { const a = new (window.AudioContext || window.webkitAudioContext)(); [660, 880].forEach((f, i) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(.0001, a.currentTime + i * .18); g.gain.exponentialRampToValueAtTime(.15, a.currentTime + i * .18 + .02); g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + i * .18 + .35); o.start(a.currentTime + i * .18); o.stop(a.currentTime + i * .18 + .4); }); } catch {} }
Sync.on((e) => {
  const now = Store.orders();
  const added = now.filter((o) => !seen.has(o.id) && o.canteen === cid);
  if (added.length) { added.forEach((o) => { fresh.add(o.id); setTimeout(() => { fresh.delete(o.id); draw(); }, 8000); }); chime(); toast(`🔔 New order <b>${added.map((o) => o.token).join(", ")}</b>`, "good"); }
  seen = new Set(now.map((o) => o.id));
  draw();
});
if (me) { draw(); motion(); }
