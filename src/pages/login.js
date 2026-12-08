/* ==========================================================================
   Login: Student · Staff · Admin
   Students and staff create an account once (ID, name, department, mobile,
   password) and then sign in with their ID or mobile number. Admin signs in
   only; the very first admin is set up from here once.
   ========================================================================== */
import { boot, Auth } from "../js/backend.js";
await boot();

chrome("login");
$("#authBg").innerHTML = foodImg("meals", "");

const DEPARTMENTS = [
  "B.A. Tamil", "B.A. English", "B.Com", "B.Com (CA)", "B.Com (PA)", "B.B.A.", "B.Sc Mathematics", "B.Sc Physics", "B.Sc Chemistry",
  "B.Sc Computer Science", "B.C.A.", "B.Sc Information Technology", "B.Sc Biotechnology", "B.Sc Microbiology", "B.Sc Costume Design & Fashion",
  "B.Sc Nutrition & Dietetics", "M.A.", "M.Com", "M.Sc", "M.C.A.", "Teaching staff", "Office / administration", "Canteen", "Other",
];

const ROLES = {
  student: {
    noun: "Student", idLabel: "Register number", idPh: "e.g. 23UCS014", dest: "student.html",
    sub: { in: "Sign in with your register number or mobile number.", up: "Create your canteen account once — it takes a minute." },
    art: ["Welcome to the<br><em style='color:var(--gold-2)'>Smart Canteen</em>.", "Order from Annapoorna Canteen, Kaveri Kitchen or Madhuram Bakery — pre-order before 10 AM and collect with your token."],
    list: [["01", "Pre-order before 10 AM", "Breakfast and lunch for the day"], ["02", "Pay with GPay", "Scan the QR for the exact amount"], ["03", "Collect with your token", "Get notified when food is ready"]],
  },
  staff: {
    noun: "Staff", idLabel: "Staff ID", idPh: "e.g. VCW-ST-104", dest: "staff.html",
    sub: { in: "Sign in with your staff ID or mobile number.", up: "Create your staff account once — it takes a minute." },
    art: ["Order anytime,<br><em style='color:var(--gold-2)'>no queue</em>.", "Staff can order from all three canteens at any time of the day, and cancel within 2 minutes if plans change."],
    list: [["01", "No time limits", "Breakfast, lunch and snacks — anytime"], ["02", "Pay with GPay", "Or cash at Kaveri Kitchen"], ["03", "Cancel within 2 minutes", "Straight from My Orders"]],
  },
  admin: {
    noun: "Admin", idLabel: "Admin ID", idPh: "Admin ID", dest: "admin.html",
    sub: { in: "Canteen committee and college administration.", setup: "No admin account exists yet. Set up the first one — keep these details safe." },
    art: ["Every canteen,<br><em style='color:var(--gold-2)'>one view</em>.", "Live orders, the kitchen board, the food schedule, menus, accounts and the day’s reports — in one control room."],
    list: [["01", "Live orders & kitchen board", "Every outlet, updated instantly"], ["02", "Menu & schedule", "Prices, availability, timings"], ["03", "Reports & accounts", "Revenue, top dishes, registered users"]],
  },
};

const params = new URLSearchParams(location.search);
let role = ROLES[params.get("role")] ? params.get("role") : "student";
let mode = params.get("mode") === "signup" ? "up" : "in";
let adminExists = true;

const pwField = (id, label, ac, ph = "••••••••") => `
  <label class="field"><span>${label}</span>
    <div class="pw-wrap"><input id="${id}" type="password" required autocomplete="${ac}" placeholder="${ph}"><button type="button" class="pw-toggle" data-for="${id}">Show</button></div>
  </label>`;

function formHTML() {
  const R = ROLES[role];
  if (role === "admin" && mode === "setup") return `
    <label class="field"><span>Admin ID</span><input id="f-id" required placeholder="e.g. ADMIN01" autocomplete="username"></label>
    <label class="field"><span>Full name</span><input id="f-name" required placeholder="Your name" autocomplete="name"></label>
    <label class="field"><span>Mobile number</span><div class="phone"><b>+91</b><input id="f-mobile" inputmode="numeric" maxlength="10" required placeholder="10-digit mobile" autocomplete="tel-national"></div></label>
    ${pwField("f-pw", "Password (min 8 characters)", "new-password")}
    ${pwField("f-pw2", "Confirm password", "new-password")}
    <div class="form-error" id="err"></div>
    <button class="btn block" type="submit" id="submitBtn">Create admin &amp; open dashboard <span class="arr">→</span></button>
    <button class="linkbtn" type="button" data-mode="in">← Back to admin sign in</button>`;
  if (mode === "up") return `
    <div class="grid-2-tight">
      <label class="field"><span>${R.idLabel}</span><input id="f-id" required placeholder="${R.idPh}" autocomplete="username"></label>
      <label class="field"><span>Mobile number</span><div class="phone"><b>+91</b><input id="f-mobile" inputmode="numeric" maxlength="10" required placeholder="10-digit mobile" autocomplete="tel-national"></div></label>
    </div>
    <label class="field"><span>Full name</span><input id="f-name" required placeholder="As in college records" autocomplete="name"></label>
    <label class="field"><span>Department</span><input id="f-dept" list="deptList" placeholder="Choose or type your department"><datalist id="deptList">${DEPARTMENTS.map((d) => `<option value="${d}">`).join("")}</datalist></label>
    <div class="grid-2-tight">
      ${pwField("f-pw", "Password", "new-password", "Min 6 characters")}
      ${pwField("f-pw2", "Confirm password", "new-password", "Repeat password")}
    </div>
    <div class="form-error" id="err"></div>
    <button class="btn block" type="submit" id="submitBtn">Create ${R.noun.toLowerCase()} account <span class="arr">→</span></button>
    <p class="muted center switch-line">Already have an account? <button class="linkbtn" type="button" data-mode="in">Sign in</button></p>`;
  return `
    <label class="field"><span>${R.idLabel} or mobile number</span><input id="f-login" required placeholder="${R.idPh} or 10-digit mobile" autocomplete="username"></label>
    ${pwField("f-pw", "Password", "current-password")}
    <div class="form-error" id="err"></div>
    <button class="btn block" type="submit" id="submitBtn">Sign in <span class="arr">→</span></button>
    ${role === "admin"
      ? (adminExists ? "" : `<p class="muted center switch-line">First time here? <button class="linkbtn" type="button" data-mode="setup">Set up the admin account</button></p>`)
      : `<p class="muted center switch-line">New here? <button class="linkbtn" type="button" data-mode="up">Create an account</button></p>`}`;
}

function draw(animate = true) {
  const R = ROLES[role];
  $$(".role-tabs button").forEach((b, i) => { b.classList.toggle("on", b.dataset.role === role); if (b.dataset.role === role) $("#slider").style.transform = `translateX(${i * 100}%)`; });
  $("#slider").style.background = role === "admin" ? "var(--deep)" : "var(--emerald)";
  if (role === "admin" && mode === "up") mode = "in";
  $("#formEyebrow").textContent = mode === "up" ? "New account" : mode === "setup" ? "First-time setup" : "Secure sign-in";
  $("#formTitle").textContent = mode === "up" ? `Create ${R.noun.toLowerCase()} account` : mode === "setup" ? "Set up admin" : `${R.noun} sign in`;
  $("#formSub").textContent = R.sub[mode] || R.sub.in;
  $("#modeSeg").innerHTML = role === "admin" ? "" : `<button type="button" data-mode="in" class="${mode === "in" ? "on" : ""}">Sign in</button><button type="button" data-mode="up" class="${mode === "up" ? "on" : ""}">Create account</button>`;
  $("#modeSeg").style.display = role === "admin" ? "none" : "";
  $("#authForm").innerHTML = formHTML();
  $("#artTitle").dataset.split = ""; $("#artTitle").classList.remove("in"); $("#artTitle").innerHTML = R.art[0];
  $("#artText").textContent = R.art[1];
  $("#artList").innerHTML = R.list.map(([n, a, b]) => `<div><span class="ic">${n}</span><div><b>${a}</b><small>${b}</small></div></div>`).join("");
  if (animate) { [$("#authForm"), $("#formTitle"), $("#artText")].forEach((e) => { e.classList.remove("fade-swap"); void e.offsetWidth; e.classList.add("fade-swap"); }); $("#artList").classList.remove("in"); }
  motion();
  const s = Store.session(role);
  if (s && $("#f-login")) $("#f-login").value = s.id;
  $$("[data-mode]").forEach((b) => (b.onclick = () => { mode = b.dataset.mode; draw(); $("#authForm input")?.focus(); }));
  $$(".pw-toggle").forEach((b) => (b.onclick = () => { const p = $("#" + b.dataset.for); p.type = p.type === "password" ? "text" : "password"; b.textContent = p.type === "password" ? "Show" : "Hide"; }));
  $$("#f-mobile").forEach((m) => (m.oninput = () => (m.value = m.value.replace(/\D/g, "").slice(0, 10))));
  history.replaceState(null, "", "?role=" + role + (mode === "up" ? "&mode=signup" : "") + (params.get("next") ? "&next=" + encodeURIComponent(params.get("next")) : ""));
}

$$(".role-tabs button").forEach((b) => (b.onclick = async () => {
  role = b.dataset.role; mode = "in"; draw();
  if (role === "admin") { try { adminExists = await Auth.adminExists(); } catch { adminExists = true; } if (role === "admin" && mode === "in") draw(false); }
}));

const val = (id) => ($("#" + id)?.value || "").trim();
const fail = (m) => { $("#err").textContent = m; $("#submitBtn").disabled = false; $("#submitBtn").innerHTML = $("#submitBtn").dataset.label; };

$("#authForm").onsubmit = async (e) => {
  e.preventDefault();
  const btn = $("#submitBtn"); btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = "Please wait…"; $("#err").textContent = "";
  try {
    let acc;
    if (mode === "in") {
      if (!val("f-login")) return fail("Enter your ID or mobile number.");
      if (!$("#f-pw").value) return fail("Enter your password.");
      acc = await Auth.login(val("f-login"), role, $("#f-pw").value);
    } else {
      if ($("#f-pw").value !== $("#f-pw2").value) return fail("The two passwords don’t match.");
      acc = mode === "setup"
        ? await Auth.setupFirstAdmin({ id: val("f-id"), name: val("f-name"), mobile: val("f-mobile"), password: $("#f-pw").value })
        : await Auth.register({ id: val("f-id"), role, name: val("f-name"), mobile: val("f-mobile"), department: val("f-dept"), password: $("#f-pw").value });
      toast(mode === "setup" ? "Admin account created" : `Welcome, <b>${esc(acc.name.split(" ")[0])}</b> — your account is ready`, "good");
    }
    Store.login({ ...acc, role, at: Date.now() });
    btn.innerHTML = "Opening…";
    const next = params.get("next"); const dest = ROLES[role].dest;
    setTimeout(() => (location.href = next && next.startsWith(dest) ? next : dest), 500);
  } catch (err) { fail(err.message || "Something went wrong. Please try again."); }
};

draw(false);
if (role === "admin") { try { adminExists = await Auth.adminExists(); } catch {} draw(false); }
