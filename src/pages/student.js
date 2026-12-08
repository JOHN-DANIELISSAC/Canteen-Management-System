/* ==========================================================================
   Ordering app for students (student.html) and staff (staff.html).
   Pick canteen → menu → cart → GPay/cash → My Orders (live).
   Staff order with no time limits. Anyone can cancel within 2 minutes.
   ========================================================================== */
import { boot } from "../js/backend.js";
await boot();

const ROLE = document.body.dataset.role === "staff" ? "staff" : "student";
const STAFF = ROLE === "staff";
const CANCEL_MS = 2 * 60 * 1000; // orders can be cancelled for 2 minutes after placing
const me = requireRole(ROLE);
/* Staff have no time restriction: every category is always open for them. */
const win = (c, cat) => (STAFF ? { open: true, reason: "Staff · order anytime", left: null } : windowState(c, cat));
if (me) {
  chrome(location.hash.startsWith("#orders") ? "orders" : "student");
  footer();
  seedDemo();
}

const ICON = {
  sunrise: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v3M4.9 8.9 7 11M2 17h20M17 11l2.1-2.1M6 17a6 6 0 0 1 12 0M8 21h8"/></svg>`,
  sun: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`,
  cup: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 9h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6V9zM17 11h1.5a2.5 2.5 0 0 1 0 5H17M8 2.5c-.6 1 .6 2-.1 3M12 2.5c-.6 1 .6 2-.1 3"/></svg>`,
  bell: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>`,
  bag: `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M14 22h36l-3 32H17z"/><path d="M24 26v-6a8 8 0 0 1 16 0v6"/><path d="M26 40c2 3 10 3 12 0" stroke-linecap="round"/></svg>`,
  gpay: `<svg width="28" height="28" viewBox="0 0 48 48"><path fill="#4285F4" d="M24 19.6v8.2h11.5c-.5 3-3.6 8.7-11.5 8.7-6.9 0-12.6-5.7-12.6-12.7S17.1 11.1 24 11.1c3.9 0 6.6 1.7 8.1 3.1l5.5-5.3C34.1 5.6 29.5 3.5 24 3.5 12.7 3.5 3.5 12.7 3.5 24S12.7 44.5 24 44.5c11.8 0 19.7-8.3 19.7-20 0-1.3-.1-2.4-.4-3.4z"/><path fill="#34A853" d="M6.1 14.5l6.7 4.9C14.6 15 18.9 11.1 24 11.1c3.9 0 6.6 1.7 8.1 3.1l5.5-5.3C34.1 5.6 29.5 3.5 24 3.5c-7.9 0-14.6 4.5-17.9 11z" opacity=".0"/></svg>`,
  cash: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#1f7a45" stroke-width="1.8"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.8"/><path d="M6 9v.01M18 15v.01" stroke-linecap="round" stroke-width="2.6"/></svg>`,
};

/* ───────────── Router ───────────── */
let state = { canteen: null, cat: null };
function route() {
  const h = location.hash.replace(/^#/, "");
  const [view, a, b] = h.split("/");
  $$(".main-nav a").forEach((x) => x.classList.toggle("on", (view === "orders" ? "My Orders" : "Order Food") === x.textContent));
  document.body.classList.remove("nav-open");
  $("#cartFab").classList.remove("show");
  if (view === "canteen" && canteenById(a)) return renderMenu(a, b);
  if (view === "orders") return renderOrders(a);
  return renderPicker();
}
addEventListener("hashchange", () => { route(); scrollTo({ top: 0, behavior: "smooth" }); });

/* ───────────── Header bits ───────────── */
function headBar(eyebrow, title, extra = "") {
  const unread = Store.notifications(me.id).filter((n) => !n.read).length;
  return `
  <div class="app-head">
    <div>
      <div class="crumbs">${eyebrow}</div>
      <h1 class="lines">${title}</h1>
    </div>
    <div style="display:flex;gap:10px;align-items:center;position:relative">
      ${extra}
      <button class="bell" id="bellBtn" aria-label="Notifications">${ICON.bell}${unread ? `<span class="dot">${unread}</span>` : ""}</button>
      <div class="notes" id="notes"></div>
    </div>
  </div>`;
}
function wireBell() {
  const btn = $("#bellBtn"), box = $("#notes"); if (!btn) return;
  btn.onclick = (e) => {
    e.stopPropagation();
    const list = Store.notifications(me.id);
    box.innerHTML = `<h4>Notifications</h4>` + (list.length ? list.slice(0, 8).map((n) => `<a class="note" href="#orders/${n.order}"><span class="ic">✓</span><div>${esc(n.text)}<small>${ago(n.at)}</small></div></a>`).join("") : `<div class="note"><div class="muted">You’re all caught up.</div></div>`);
    box.classList.toggle("open");
    Store.set("notes." + me.id, list.map((n) => ({ ...n, read: true })));
    $(".dot", btn)?.remove();
  };
  document.addEventListener("click", () => box.classList.remove("open"));
}

/* ───────────── 1 · Canteen picker ───────────── */
const COVER = { annapoorna: "meals", kaveri: "parotta", madhuram: "cake" };
function renderPicker() {
  const hr = Clock.now().getHours();
  const greet = hr < 12 ? "Good morning" : hr < 16 ? "Good afternoon" : "Good evening";
  const active = Store.orders().filter((o) => o.student.id === me.id && ["placed", "preparing", "ready"].includes(o.status));
  $("#view").innerHTML = `
    ${headBar(`<span>${greet}, ${esc(me.name.split(" ")[0])}</span>`, `Where would you like<br>to <em>eat</em> today?`)}
    ${active.length ? `<a href="#orders" class="window-note open" data-reveal style="text-decoration:none">
        <b>${active.length} active order${active.length > 1 ? "s" : ""}</b> — ${active.map((o) => `${o.token} · ${STATUS[o.status].short}`).join(", ")}<span style="margin-left:auto">Track →</span></a>` : ""}
    <div class="pick-grid">
      ${CANTEENS.map((c, i) => {
        const open = STAFF || canteenOpen(c);
        const bf = win(c, "breakfast");
        return `
        <a class="pick" href="#canteen/${c.id}" data-reveal style="--d:${i * 120}">
          <div class="pick-img">${foodImg(COVER[c.id], c.name)}
            <span class="chip gold">${c.kind}</span>
            <span class="chip ${open ? "green" : "red"} open-tag">${STAFF ? "● Order anytime" : open ? "● Open now" : "Closed"}</span>
          </div>
          <div class="pick-body">
            <h3>${c.name}</h3>
            <p>${esc(c.blurb)}</p>
            <div class="pick-meta">
              <span class="chip">${STAFF ? "Staff · no time limit" : bf.open ? "Pre-order open · till 10 AM" : "Pre-order 8 – 10 AM"}</span>
              <span class="chip">Lunch ${c.windows.lunch.pickupAt ? fmtHM(c.windows.lunch.pickupAt) : ""}</span>
              <span class="chip ${c.payments.includes("cash") ? "gold" : ""}">${c.payments.includes("cash") ? "GPay + Cash" : "GPay only"}</span>
            </div>
          </div>
        </a>`;
      }).join("")}
    </div>`;
  wireBell(); motion();
}

/* ───────────── 2 · Menu + cart ───────────── */
function renderMenu(cid, cat) {
  const c = canteenById(cid);
  if (!cat || !CATEGORIES.find((x) => x.id === cat)) {
    // default to the first category that is open now
    cat = (CATEGORIES.find((x) => win(c, x.id).open) || CATEGORIES[0]).id;
  }
  state = { canteen: cid, cat };
  $("#view").innerHTML = `
    ${headBar(`<a href="#">Canteens</a> <span>/</span> <span>${esc(c.name)}</span>`, `${c.name.split(" ")[0]} <em>${c.name.split(" ").slice(1).join(" ")}</em>`)}
    <div class="canteen-banner" data-reveal>
      ${foodImg(COVER[cid], "")}
      <div class="in">
        <div><span class="eyebrow light">${esc(c.place)}</span><h2>${esc(c.blurb.split(".")[0])}.</h2><p>${esc(c.paymentNote)}</p></div>
        <div class="banner-facts">
          <div class="f"><b>Order</b>${STAFF ? "Anytime (staff)" : "8:00 – 10:00 AM"}</div>
          <div class="f"><b>${cid === "madhuram" ? "Cake / lunch" : "Lunch"} ready</b>${c.windows.lunch.pickup}</div>
          <div class="f"><b>Evening</b>${c.evening}</div>
        </div>
      </div>
    </div>
    <div class="menu-layout">
      <div>
        <div class="cat-tabs" id="catTabs"></div>
        <div id="windowNote"></div>
        <div class="dish-grid stagger" id="dishes"></div>
      </div>
      <aside class="cart" id="cart"></aside>
    </div>`;
  wireBell(); drawTabs(); drawDishes(); drawCart(); motion();
}
function drawTabs() {
  const c = canteenById(state.canteen);
  $("#catTabs").innerHTML = CATEGORIES.map((k) => {
    const w = win(c, k.id);
    const note = STAFF ? "Anytime · staff" : k.id === "lunch" ? `Pre-order · ready ${c.windows.lunch.pickupAt ? fmtHM(c.windows.lunch.pickupAt) : ""}` : k.note;
    return `<button class="cat-tab ${k.id === state.cat ? "on" : ""}" data-cat="${k.id}"><span class="ic">${ICON[k.icon]}</span><span><b>${k.label}</b><small>${note}</small></span><i class="state ${w.open ? "open" : ""}" title="${w.reason}"></i></button>`;
  }).join("");
  $$(".cat-tab").forEach((b) => (b.onclick = () => { history.replaceState(null, "", `#canteen/${state.canteen}/${b.dataset.cat}`); state.cat = b.dataset.cat; drawTabs(); drawDishes(true); }));
}
function drawDishes(anim) {
  const c = canteenById(state.canteen); const w = win(c, state.cat);
  const cart = Store.cart();
  const pct = w.open ? Math.max(4, Math.min(100, (w.left / (toMin(c.windows[state.cat].order[1]) - toMin(c.windows[state.cat].order[0]))) * 100)) : 0;
  const msg = STAFF ? `Staff ordering — no time limit. Your order goes to the kitchen straight away; collect it when My Orders shows <b>Ready</b>. You can cancel within 2 minutes of placing it.` : {
    breakfast: w.open ? `Breakfast ordering is open — ${w.reason}. Collect at the counter once your token is ready.` : `${w.reason}. Breakfast can be ordered between 8:00 and 10:00 AM.`,
    lunch: w.open ? `Lunch pre-order is open — ${w.reason}. Your lunch will be ready at ${c.windows.lunch.pickup}.` : `${w.reason}. Lunch must be pre-ordered between 8:00 and 10:00 AM.`,
    snacks: w.open ? `Snacks can be bought anytime during service hours — no pre-order needed.` : `${w.reason}. Snacks are served 8:00 AM – 5:00 PM.`,
  }[state.cat];
  $("#windowNote").innerHTML = `<div class="window-note ${w.open ? "open" : "closed"}">${w.open ? "●" : "◷"} <span>${msg}</span>${w.open && !STAFF && state.cat !== "snacks" ? `<span class="bar" title="time left"><i style="width:${pct}%"></i></span>` : ""}</div>`;
  const items = Store.menu(state.canteen).filter((m) => m.cat === state.cat);
  $("#dishes").innerHTML = items.map((m) => {
    const q = cart.canteen === state.canteen ? cart.items[m.id] || 0 : 0;
    const off = !m.available ? "Sold out today" : !w.open ? w.reason : "";
    return `
    <article class="dish ${off ? "off" : ""}" data-off="${esc(off)}">
      <div class="dish-img">${foodImg(m.img, m.name)}${m.tag ? `<span class="chip gold">${esc(m.tag)}</span>` : ""}</div>
      <div class="dish-body">
        <div class="dish-name"><i class="veg" title="Vegetarian"></i>${esc(m.name)}</div>
        <p class="dish-desc">${esc(m.desc)}</p>
        <div class="dish-foot">
          <span class="price">${rupee(m.price)}</span>
          ${q ? `<span class="qty"><button data-dec="${m.id}" aria-label="Remove one">−</button><span>${q}</span><button data-inc="${m.id}" aria-label="Add one" ${off ? "disabled" : ""}>+</button></span>`
              : `<button class="add" data-inc="${m.id}" ${off ? "disabled" : ""}>ADD +</button>`}
        </div>
      </div>
    </article>`;
  }).join("");
  wireQty($("#dishes"));
  if (anim) { $("#dishes").classList.remove("in"); requestAnimationFrame(() => $("#dishes").classList.add("in")); }
}
function wireQty(root) {
  $$("[data-inc]", root).forEach((b) => (b.onclick = () => changeQty(b.dataset.inc, 1)));
  $$("[data-dec]", root).forEach((b) => (b.onclick = () => changeQty(b.dataset.dec, -1)));
}
function changeQty(id, d) {
  const it = Store.item(id); let cart = Store.cart();
  if (d > 0 && cart.canteen && cart.canteen !== it.canteen && Object.keys(cart.items).length) {
    const m = modal(`<div class="modal-head"><span class="eyebrow">One canteen at a time</span><h3>Start a new cart?</h3><p class="muted">Your cart has items from <b>${canteenById(cart.canteen).name}</b>. Orders are collected from one canteen, so adding this will clear it.</p></div>
      <div class="modal-actions"><button class="btn ghost" data-close>Keep cart</button><button class="btn" id="clearGo">Clear &amp; add</button></div>`);
    $("#clearGo", m).onclick = () => { Store.saveCart({ canteen: it.canteen, items: { [id]: 1 } }); closeModal(); drawDishes(); drawCart(); };
    return;
  }
  if (d > 0) {
    const w = win(canteenById(it.canteen), it.cat);
    if (!w.open) return toast(w.reason, "warn");
    if (!it.available) return toast("Sold out today", "warn");
    if ((cart.items[id] || 0) >= 10) return toast("Max 10 per item", "warn");
  }
  cart.canteen = it.canteen;
  cart.items[id] = Math.max(0, (cart.items[id] || 0) + d);
  if (!cart.items[id]) delete cart.items[id];
  if (!Object.keys(cart.items).length) cart.canteen = null;
  Store.saveCart(cart);
  if (d > 0 && cart.items[id] === 1) toast(`<b>${esc(it.name)}</b> added to cart`);
  drawDishes(); drawCart();
}
function cartLines() {
  const cart = Store.cart();
  return Object.entries(cart.items).map(([id, qty]) => ({ ...Store.item(id), qty })).filter((x) => x.id);
}
function drawCart() {
  const box = $("#cart"); if (!box) return;
  const lines = cartLines(); const cart = Store.cart();
  const count = lines.reduce((s, x) => s + x.qty, 0), total = lines.reduce((s, x) => s + x.qty * x.price, 0);
  $("#fabCount").textContent = `${count} item${count === 1 ? "" : "s"} · ${rupee(total)}`;
  $("#cartFab").classList.toggle("show", count > 0 && !!state.canteen);
  $("#cartFab").onclick = () => box.classList.add("open");
  if (!lines.length) {
    box.innerHTML = `<div class="cart-head"><h3>Your cart</h3></div><div class="cart-empty">${ICON.bag}<b>Your cart is empty</b><p style="margin:6px 0 0;font-size:14px">Add dishes from the menu to get started.</p></div>`;
    return;
  }
  const c = canteenById(cart.canteen);
  const groups = CATEGORIES.map((k) => ({ k, items: lines.filter((l) => l.cat === k.id) })).filter((g) => g.items.length);
  box.innerHTML = `
    <div class="cart-head"><div><h3>Your cart</h3><small class="muted" style="font-weight:600">${esc(c.name)}</small></div><button class="btn ghost sm" id="clearCart">Clear</button></div>
    <div class="cart-list">
      ${groups.map((g) => `
        <div class="cart-group"><h5><span>${g.k.label}</span><span>Pickup ${STAFF ? "when ready" : c.windows[g.k.id].pickup.split("·")[0]}</span></h5>
          ${g.items.map((l) => `<div class="cart-row"><i class="veg"></i><span class="nm">${esc(l.name)}<small>${rupee(l.price)} each</small></span><span class="qty"><button data-dec="${l.id}">−</button><span>${l.qty}</span><button data-inc="${l.id}">+</button></span><span class="amt">${rupee(l.qty * l.price)}</span></div>`).join("")}
        </div>`).join("")}
    </div>
    <div class="cart-foot">
      <div class="bill"><div><span class="muted">Items (${count})</span><span>${rupee(total)}</span></div><div><span class="muted">Packing &amp; service</span><span style="color:var(--good);font-weight:700">Free</span></div><div class="tot"><span>To pay</span><span>${rupee(total)}</span></div></div>
      ${groups.length > 1 ? `<p class="muted" style="font-size:12.5px;margin:-4px 0 12px">Placed as ${groups.length} orders — one token per pickup time.</p>` : ""}
      <button class="btn gold block" id="checkoutBtn">Checkout · ${rupee(total)} <span class="arr">→</span></button>
    </div>`;
  wireQty(box);
  $("#clearCart").onclick = () => { Store.saveCart({ canteen: null, items: {} }); drawDishes(); drawCart(); };
  $("#checkoutBtn").onclick = () => { box.classList.remove("open"); checkout(); };
}
document.addEventListener("click", (e) => { const cart = $("#cart"); if (cart && cart.classList.contains("open") && !e.target.closest("#cart,#cartFab,.modal-wrap")) cart.classList.remove("open"); });

/* ───────────── 3 · Checkout ───────────── */
function checkout() {
  const lines = cartLines(); const cart = Store.cart(); const c = canteenById(cart.canteen);
  const closed = lines.filter((l) => !win(c, l.cat).open || !l.available);
  if (closed.length) {
    toast(`${closed.map((l) => l.name).join(", ")} can’t be ordered right now and ${closed.length > 1 ? "were" : "was"} removed.`, "warn");
    closed.forEach((l) => delete cart.items[l.id]); Store.saveCart(cart); drawDishes(); drawCart();
    if (!Object.keys(cart.items).length) return;
  }
  const pickupOf = (cat) => (STAFF ? "As soon as ready" : c.windows[cat].pickup);
  const L = cartLines(); const total = L.reduce((s, x) => s + x.qty * x.price, 0);
  const groups = CATEGORIES.map((k) => ({ k, items: L.filter((l) => l.cat === k.id) })).filter((g) => g.items.length);
  let pay = c.payments[0];

  const m = modal(`
    <div class="stepper"><i class="on"></i><i></i><i></i></div>
    <div id="step"></div>`);

  const step1 = () => {
    $(".stepper", m).innerHTML = `<i class="on"></i><i></i><i></i>`;
    $("#step", m).innerHTML = `
      <div class="modal-head"><span class="eyebrow">Step 1 of 3 · Review</span><h3>Confirm your order</h3><p class="muted">${esc(c.name)} · ${esc(c.place)}</p></div>
      <div class="split-note">
        ${groups.map((g) => `<div class="row"><span><b>${g.k.label}</b> · ${g.items.map((i) => `${i.qty}× ${esc(i.name)}`).join(", ")}</span><b>${rupee(g.items.reduce((s, i) => s + i.qty * i.price, 0))}</b></div>
          <div class="row" style="margin-top:-6px"><small class="muted" style="font-weight:600">Pickup: ${pickupOf(g.k.id)}</small></div>`).join("")}
      </div>
      <div class="bill" style="margin-top:14px"><div class="tot"><span>Total payable</span><span>${rupee2(total)}</span></div></div>
      <h4 style="margin:18px 0 0;font-size:13px;letter-spacing:.1em;text-transform:uppercase">Payment method</h4>
      <div class="pay-opts">
        <label class="pay-opt ${pay === "gpay" ? "on" : ""}" data-pay="gpay"><input type="radio" name="pay"><span class="logo">${ICON.gpay}</span><span><b>GPay / UPI</b><small>Scan QR · instant confirmation</small></span><span class="tick"></span></label>
        ${c.payments.includes("cash") ? `<label class="pay-opt ${pay === "cash" ? "on" : ""}" data-pay="cash"><input type="radio" name="pay"><span class="logo">${ICON.cash}</span><span><b>Cash at pickup</b><small>Only at Kaveri Kitchen · keep exact change</small></span><span class="tick"></span></label>` : `<p class="muted" style="font-size:13px;margin:0">${esc(c.name)} accepts online payment only.</p>`}
      </div>
      <div class="modal-actions"><button class="btn ghost" data-close>Back to menu</button><button class="btn" id="toPay">${pay === "gpay" ? "Continue to pay" : "Place order"} <span class="arr">→</span></button></div>`;
    $$(".pay-opt", m).forEach((o) => (o.onclick = () => { pay = o.dataset.pay; $$(".pay-opt", m).forEach((x) => x.classList.toggle("on", x === o)); $("#toPay", m).innerHTML = (pay === "gpay" ? "Continue to pay" : "Place order") + ' <span class="arr">→</span>'; }));
    $("#toPay", m).onclick = () => (pay === "gpay" ? step2() : place("cash"));
  };

  let timerId;
  const step2 = () => {
    $(".stepper", m).innerHTML = `<i class="on"></i><i class="on"></i><i></i>`;
    $("#step", m).innerHTML = `
      <div class="modal-head center"><span class="eyebrow plain">Step 2 of 3 · Pay with GPay</span><h3>Scan &amp; pay</h3></div>
      <div class="qr-box">
        <div class="qr-amount">${rupee2(total)}</div>
        <div class="qr-to">to <b>${esc(c.name)}</b> · VCW Smart Canteen</div>
        <div class="qr-frame"><img src="img/gpay-qr.png" alt="Payment QR code"><span class="qr-scan"></span></div>
        <div class="upi-row"><span class="chip">Amount: <b>${rupee2(total)}</b></span><span class="chip">Ref: <b id="payRef">VCW${Date.now().toString().slice(-6)}</b></span><span class="chip gold">Expires in <b class="timer" id="timer">05:00</b></span></div>
        <p class="muted" style="font-size:13px;margin:10px 0 0">Open GPay → Scan QR → enter <b>${rupee2(total)}</b> exactly → pay. Then tap “I have paid”.</p>
      </div>
      <div class="modal-actions"><button class="btn ghost" id="back1">Back</button><button class="btn gold" id="paid">I have paid ${rupee(total)} <span class="arr">→</span></button></div>`;
    let left = 300;
    clearInterval(timerId);
    timerId = setInterval(() => { left--; const t = $("#timer", m); if (!t) return clearInterval(timerId); t.textContent = `${String(left / 60 | 0).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`; if (left <= 0) { clearInterval(timerId); toast("QR expired — please try again", "warn"); step1(); } }, 1000);
    $("#back1", m).onclick = () => { clearInterval(timerId); step1(); };
    $("#paid", m).onclick = () => {
      clearInterval(timerId);
      $("#paid", m).innerHTML = "Verifying payment…"; $("#paid", m).disabled = true;
      setTimeout(() => place("gpay"), 1300);
    };
  };

  const place = async (method) => {
    // re-check the clock at the moment of placing
    const late = groups.filter((g) => !win(c, g.k.id).open);
    if (late.length) { toast(`${late.map((g) => g.k.label).join(", ")} ordering closed just now.`, "warn"); closeModal(); drawDishes(); drawCart(); return; }
    const now = Clock.now().getTime(); const group = "G" + now.toString(36).toUpperCase();
    const tokens = [];
    for (const g of groups) tokens.push(await Store.nextTokenAsync(c.id));
    const orders = groups.map((g, i) => {
      const n = tokens[i];
      return {
        id: "ORD" + (now + i).toString(36).toUpperCase().slice(-7), group, token: `${c.code}-${n}`, canteen: c.id, category: g.k.id,
        items: g.items.map((x) => ({ id: x.id, name: x.name, price: x.price, qty: x.qty, img: x.img })),
        total: g.items.reduce((s, x) => s + x.qty * x.price, 0), payment: method, paid: method === "gpay",
        status: "placed", student: { id: me.id, name: me.name, role: ROLE, mobile: me.mobile || "" }, role: ROLE, createdAt: now,
        pickup: pickupOf(g.k.id), pickupAt: STAFF ? null : c.windows[g.k.id].pickupAt,
        history: [{ status: "placed", at: now, by: ROLE }], code: String(1000 + Math.floor(Math.random() * 9000)),
        ref: method === "gpay" ? ($("#payRef", m)?.textContent || "") : "",
      };
    });
    Store.addOrders(orders);
    Store.saveCart({ canteen: null, items: {} });
    orders.forEach((o) => (known[o.id] = o.status)); saveKnown();
    $(".stepper", m).innerHTML = `<i class="on"></i><i class="on"></i><i class="on"></i>`;
    $("#step", m).innerHTML = `
      <div class="success">
        <svg class="check" viewBox="0 0 100 100"><circle cx="50" cy="50" r="45"/><path d="M30 52l13 13 27-29"/></svg>
        <span class="eyebrow plain">${method === "gpay" ? "Payment received · " + rupee2(total) : "Pay " + rupee2(total) + " in cash at pickup"}</span>
        <h3 class="h3" style="color:var(--deep);margin-top:8px">Order confirmed!</h3>
        <p class="muted">We’ll notify you when your food is ready. Show your token and pickup code at the counter. Changed your mind? You can cancel from My Orders within <b>2 minutes</b>.</p>
        <div class="tokens">${orders.map((o) => `<div class="token-row"><span class="token">${o.token}</span><div><b>${catLabel(o.category)}</b> · ${o.items.length} item${o.items.length > 1 ? "s" : ""} · ${rupee(o.total)}<small>Pickup ${o.pickup} · Code ${o.code}</small></div></div>`).join("")}</div>
        <div class="modal-actions" style="justify-content:center"><button class="btn ghost" data-close>Order more</button><a class="btn" href="#orders" id="goOrders">Track in My Orders <span class="arr">→</span></a></div>
      </div>`;
    $("#goOrders", m).onclick = () => closeModal();
    drawDishes(); drawCart();
  };
  step1();
}

/* ───────────── 4 · My Orders ───────────── */
let orderFilter = "active";
function renderOrders(focusId) {
  const mine = Store.orders().filter((o) => o.student.id === me.id);
  const active = mine.filter((o) => ["placed", "preparing", "ready"].includes(o.status));
  const past = mine.filter((o) => !["placed", "preparing", "ready"].includes(o.status));
  const list = orderFilter === "active" ? active : past;
  $("#view").innerHTML = `
    ${headBar(`<a href="#">Canteens</a> <span>/</span> <span>My Orders</span>`, `My <em>orders</em>`,
      `<div class="seg"><button data-f="active" class="${orderFilter === "active" ? "on" : ""}">Active <span class="n">${active.length}</span></button><button data-f="past" class="${orderFilter === "past" ? "on" : ""}">Completed <span class="n">${past.length}</span></button></div>`)}
    ${list.length ? `<div class="orders-list">${list.map(orderCard).join("")}</div>` : `
      <div class="empty" data-reveal>${ICON.bag.replace("<svg", '<svg style="width:70px;height:70px;color:var(--gold-2);margin:auto"')}
        <h3>${orderFilter === "active" ? "No active orders" : "No completed orders yet"}</h3>
        <p class="muted">${orderFilter === "active" ? (STAFF ? "Pick a canteen and order anytime — no time limits for staff." : "Pick a canteen and place your first order — pre-orders close at 10:00 AM.") : "Orders appear here once you collect them."}</p>
        <a class="btn mt" href="#">Browse canteens <span class="arr">→</span></a></div>`}`;
  $$(".seg button").forEach((b) => (b.onclick = () => { orderFilter = b.dataset.f; renderOrders(); }));
  wireBell(); wireCancel(); motion();
  if (focusId) { const el = document.getElementById("o-" + focusId); el && el.scrollIntoView({ behavior: "smooth", block: "center" }); }
}
const cancelledBySelf = (o) => { const h = [...o.history].reverse().find((x) => x.status === "cancelled"); return !!h && h.by === (o.role || o.student.role || "student"); };
const msLeft = (o) => CANCEL_MS - (Clock.now().getTime() - o.createdAt);
const canCancel = (o) => o.status === "placed" && msLeft(o) > 0;
const leftText = (o) => { const t = Math.max(0, Math.ceil(msLeft(o) / 1000)); return `${t / 60 | 0}:${String(t % 60).padStart(2, "0")}`; };
function wireCancel() {
  $$("[data-cancel]").forEach((b) => (b.onclick = () => {
    const o = Store.order(b.dataset.cancel); if (!o) return;
    const m = modal(`<div class="modal-head"><span class="eyebrow">Cancel order · ${o.token}</span><h3>Cancel this order?</h3>
      <p class="muted">${o.items.map((i) => `${i.qty}× ${esc(i.name)}`).join(", ")} from ${esc(canteenById(o.canteen).name)}.${o.paid ? ` Your GPay payment of <b>${rupee(o.total)}</b> will be refunded within 3 working days.` : ""}</p></div>
      <div class="modal-actions"><button class="btn ghost" data-close>Keep order</button><button class="btn dark" id="yesCancel">Yes, cancel</button></div>`);
    $("#yesCancel", m).onclick = () => {
      const cur = Store.order(o.id);
      if (!cur || !canCancel(cur)) { closeModal(); toast("Too late — the 2-minute cancel window has passed or the kitchen has started.", "warn"); return renderOrders(); }
      known[o.id] = "cancelled"; saveKnown(); // no notification for our own cancel
      Store.setStatus(o.id, "cancelled", ROLE);
      closeModal(); toast(`${o.token} cancelled`, "warn"); renderOrders();
    };
  }));
}
/* Tick the cancel countdowns; redraw when one runs out. */
setInterval(() => {
  const spans = $$("[data-left]"); if (!spans.length) return;
  let expired = false;
  spans.forEach((sp) => { const o = Store.order(sp.dataset.left); if (!o || !canCancel(o)) expired = true; else sp.textContent = leftText(o); });
  if (expired && location.hash.startsWith("#orders")) renderOrders();
}, 1000);
function orderCard(o) {
  const c = canteenById(o.canteen);
  const stepIdx = STATUS[o.status].step;
  const when = (s) => { const h = o.history.find((x) => x.status === s); return h ? fmtTime(h.at) : ""; };
  const steps = [
    ["placed", "Order placed", o.payment === "gpay" ? `Paid ${rupee(o.total)} via GPay` : `Cash ${rupee(o.total)} at pickup`],
    ["preparing", "Being prepared", o.category === "lunch" ? `Kitchen starts for ${o.pickup.split("·")[0].trim()}` : "Kitchen is cooking"],
    ["ready", "Ready for pickup", `Collect at ${c.name}`],
    ["collected", "Collected", "Enjoy your meal!"],
  ];
  return `
  <article class="order-card ${o.status === "ready" ? "ready" : ""}" id="o-${o.id}" data-reveal>
    <div class="oc-head">
      <div class="left"><span class="oc-token">${o.token}</span><div><b>${esc(c.name)}</b><small>${catLabel(o.category)} · ${fmtDate(o.createdAt)}, ${fmtTime(o.createdAt)}</small></div></div>
      ${pill(o.status)}
    </div>
    <div class="oc-body">
      <div>
        <div class="oc-items">${o.items.map((i) => `<div class="oc-item">${foodImg(i.img, i.name)}<span class="nm">${esc(i.name)}<small>${i.qty} × ${rupee(i.price)}</small></span><b>${rupee(i.qty * i.price)}</b></div>`).join("")}</div>
        <div class="oc-meta"><span>Total <b>${rupee(o.total)}</b></span><span>Payment <b>${o.payment === "gpay" ? "GPay" : "Cash"} · ${o.paid ? "Paid" : "Due at pickup"}</b></span><span>Pickup <b>${o.pickup}</b></span></div>
      </div>
      <div>
        ${o.status === "cancelled" ? `<div class="window-note closed">${cancelledBySelf(o) ? "You cancelled this order." : "This order was cancelled by the canteen."}${o.paid ? " Your GPay payment is refunded within 3 working days." : ""}</div>` : `
        <div class="track">${steps.map(([s, a, b], i) => `<div class="track-step ${i < stepIdx || (i === stepIdx && s === "collected") ? "done" : i === stepIdx ? "current" : ""} ${i <= stepIdx ? "done-ish" : ""}">
          <span class="track-dot"></span><div><b>${a}</b><small>${i <= stepIdx ? when(s) + " · " : ""}${b}</small></div></div>`).join("")}</div>
        ${["placed", "preparing", "ready"].includes(o.status) ? `<div class="pickup-code"><div><small>Pickup code — show at counter</small></div><b>${o.code}</b></div>` : ""}
        ${canCancel(o) ? `<button class="cancel-btn" data-cancel="${o.id}">Cancel order · <span data-left="${o.id}">${leftText(o)}</span> left</button>` : ""}`}
      </div>
    </div>
  </article>`;
}

/* ───────────── Live updates & notifications ───────────── */
/* Last statuses this student has seen are remembered, so a status that changed
   while the page was closed still produces a notification on the next visit. */
const known = me ? Store.get("known." + me.id, {}) : {};
const saveKnown = () => me && Store.set("known." + me.id, known);
function checkUpdates() {
  if (!me) return;
  Store.orders().filter((o) => o.student.id === me.id).forEach((o) => {
    const was = known[o.id];
    if (was && was !== o.status) {
      const c = canteenById(o.canteen);
      const text = o.status === "ready" ? `Your food is ready! Token ${o.token} at ${c.name}.` : o.status === "preparing" ? `${c.name} started preparing ${o.token}.` : o.status === "collected" ? `${o.token} collected. Enjoy your meal!` : `${o.token} was cancelled by ${c.name}.`;
      Store.pushNote(me.id, { text, at: Clock.now().getTime(), order: o.id, read: false });
      toast((o.status === "ready" ? "🔔 " : "") + esc(text), o.status === "ready" ? "good" : o.status === "cancelled" ? "warn" : "");
      if (o.status === "ready") notifyOS("Food ready · " + o.token, text);
    }
    known[o.id] = o.status;
  });
  saveKnown();
}
function notifyOS(title, body) {
  try {
    if (!("Notification" in window)) return;
    if (Notification.permission === "granted") new Notification(title, { body, icon: "assets/img/favicon.svg" });
  } catch {}
}
document.addEventListener("click", () => { if ("Notification" in window && Notification.permission === "default") Notification.requestPermission(); }, { once: true });

Sync.on((e) => {
  if (!me) return;
  if (["order:status", "order:new", "order:remote", "orders", "storage"].includes(e.type)) {
    checkUpdates();
    const v = location.hash.split("/")[0];
    if (v === "#orders") renderOrders();
    else if (!v || v === "#") { /* picker: refresh active banner */ renderPicker(); }
  }
  if (e.type === "menu" || e.type === "clock" || e.key === KEY("menuOverrides") || e.key === KEY("clockOffset")) {
    if (state.canteen && location.hash.startsWith("#canteen")) { drawTabs(); drawDishes(); drawCart(); }
  }
});
setInterval(() => { if (location.hash.startsWith("#canteen") && $("#dishes")) { drawTabs(); drawDishes(); } }, 30000);

if (me) { checkUpdates(); route(); }
