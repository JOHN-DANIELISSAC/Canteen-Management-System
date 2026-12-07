import { boot } from "../js/backend.js";
await boot();

chrome("login");
$("#authBg").innerHTML = foodImg("meals", "");

const ROLES = {
  student: {
    title: "Student login", sub: "Use your register number and ERP password.", btn: "Sign in & order",
    art: ["Welcome to the<br><em style='color:var(--gold-2)'>Smart Canteen</em>.", "Sign in with your college login details to order from Annapoorna Canteen, Kaveri Kitchen or Madhuram Bakery."],
    list: [["01", "Pre-order before 10 AM", "Breakfast and lunch for the day"], ["02", "Pay with GPay", "Scan the QR for the exact amount"], ["03", "Collect with your token", "Get notified when food is ready"]],
    fields: `<label class="field"><span>Register number</span><input id="uid" required placeholder="e.g. 23UCS014" autocomplete="username"></label>
             <label class="field"><span>Full name</span><input id="uname" required placeholder="As in college records" autocomplete="name"></label>`,
  },
  staff: {
    title: "Staff login", sub: "For canteen counter and kitchen staff.", btn: "Open kitchen board",
    art: ["Your kitchen,<br><em style='color:var(--gold-2)'>in order</em>.", "See incoming orders live, move them from new to ready and hand them over at the counter."],
    list: [["01", "Live order board", "New orders appear instantly"], ["02", "One-tap status", "Preparing → Ready → Collected"], ["03", "Students are notified", "As soon as you mark Ready"]],
    fields: `<label class="field"><span>Staff ID</span><input id="uid" required placeholder="Staff ID" autocomplete="username"></label>
             <label class="field"><span>Your canteen</span><select id="ucanteen">${CANTEENS.map((c) => `<option value="${c.id}">${c.name}</option>`).join("")}</select></label>`,
  },
  admin: {
    title: "Admin login", sub: "Canteen committee and college administration.", btn: "Open dashboard",
    art: ["Every canteen,<br><em style='color:var(--gold-2)'>one view</em>.", "Track live orders across all three outlets, manage the food schedule and menus, and read the day’s reports."],
    list: [["01", "Live orders", "Breakfast, Lunch and Snacks lists"], ["02", "Menu & schedule", "Prices, availability, timings"], ["03", "Reports", "Revenue, top dishes, completed orders"]],
    fields: `<label class="field"><span>Admin ID</span><input id="uid" required placeholder="Admin ID" autocomplete="username"></label>`,
  },
};

const params = new URLSearchParams(location.search);
let role = ROLES[params.get("role")] ? params.get("role") : "student";

function setRole(r, animate = true) {
  role = r; const R = ROLES[r];
  $$(".role-tabs button").forEach((b, i) => { b.classList.toggle("on", b.dataset.role === r); if (b.dataset.role === r) $("#slider").style.transform = `translateX(${i * 100}%)`; });
  $("#slider").style.background = r === "admin" ? "var(--deep)" : r === "staff" ? "#8a5a17" : "var(--emerald)";
  $("#formTitle").textContent = R.title; $("#formSub").textContent = R.sub;
  $("#submitBtn").innerHTML = R.btn + ' <span class="arr">→</span>';
  $("#dynFields").innerHTML = R.fields; $("#err").textContent = "";
  $("#artTitle").dataset.split = ""; $("#artTitle").classList.remove("in"); $("#artTitle").innerHTML = R.art[0];
  $("#artText").textContent = R.art[1];
  $("#artList").innerHTML = R.list.map(([n, a, b]) => `<div><span class="ic">${n}</span><div><b>${a}</b><small>${b}</small></div></div>`).join("");
  if (animate) { [$("#dynFields"), $("#formTitle"), $("#artText")].forEach((e) => { e.classList.remove("fade-swap"); void e.offsetWidth; e.classList.add("fade-swap"); }); $("#artList").classList.remove("in"); }
  motion();
  const s = Store.session(r);
  if (s && s.role === r && $("#uid")) $("#uid").value = s.id;
  history.replaceState(null, "", "?role=" + r + (params.get("next") ? "&next=" + encodeURIComponent(params.get("next")) : ""));
}
$$(".role-tabs button").forEach((b) => (b.onclick = () => setRole(b.dataset.role)));
$("#pwToggle").onclick = () => { const p = $("#pw"); p.type = p.type === "password" ? "text" : "password"; $("#pwToggle").textContent = p.type === "password" ? "Show" : "Hide"; };

$("#loginForm").onsubmit = (e) => {
  e.preventDefault();
  const id = $("#uid").value.trim(), pw = $("#pw").value;
  if (!id) return ($("#err").textContent = "Please enter your ID.");
  if (role === "student" && !$("#uname").value.trim()) return ($("#err").textContent = "Please enter your name.");
  if (pw.length < 4) return ($("#err").textContent = "Password must be at least 4 characters.");
  const s = { role, id: id.toUpperCase(), name: role === "student" ? $("#uname").value.trim() : role === "staff" ? canteenById($("#ucanteen").value).name + " Staff" : "Canteen Admin", at: Date.now() };
  if (role === "staff") s.canteen = $("#ucanteen").value;
  Store.login(s);
  $("#submitBtn").innerHTML = "Signing in…";
  const next = params.get("next");
  const dest = { student: "student.html", staff: "staff.html", admin: "admin.html" }[role];
  setTimeout(() => (location.href = next && next.startsWith(dest) ? next : dest), 450);
};

setRole(role, false);
