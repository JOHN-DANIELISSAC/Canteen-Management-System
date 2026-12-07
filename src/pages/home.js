import { boot } from "../js/backend.js";
await boot();

chrome("home"); footer();
$$("[data-img]").forEach((e) => (e.outerHTML = foodImg(e.dataset.img, e.dataset.alt)));

// marquee of dish names
const names = [...new Set(MENU.map((m) => m.name.replace(/\s*\(.*\)/, "")))];
$("#marquee").innerHTML = [...names, ...names].map((n) => `<span>${esc(n)}</span>`).join("");

// outlet cards
const coverImg = { annapoorna: "meals", kaveri: "parotta", madhuram: "cake" };
$("#outletCards").innerHTML = CANTEENS.map((c, i) => `
  <article class="outlet" data-reveal style="--d:${i * 140}">
    <div class="outlet-img">
      ${foodImg(coverImg[c.id], c.name)}
      <span class="chip gold outlet-badge">${c.kind}</span>
      <div class="outlet-title"><small>${esc(c.place)}</small><h3>${esc(c.name)}</h3></div>
    </div>
    <div class="outlet-body">
      <p>${esc(c.blurb)}</p>
      <div class="sched">
        <div><span>Order time</span><b>8:00 – 10:00 AM</b></div>
        <div><span>${c.id === "madhuram" ? "Cake / lunch received" : "Lunch received"}</span><b>${c.windows.lunch.pickup}</b></div>
        <div><span>Evening</span><b>${c.evening}</b></div>
        <div><span>Snacks</span><b>${c.snacksNote}</b></div>
        <div><span>Payment</span><b>${c.paymentNote}</b></div>
      </div>
      <a class="btn dark block" href="student.html#canteen/${c.id}">Open ${c.name.split(" ")[0]} <span class="arr">→</span></a>
    </div>
  </article>`).join("");

// highlight the current part of the day
const m = Clock.minutes();
$$(".tl").forEach((t) => t.classList.toggle("now", m >= +t.dataset.from && m < +t.dataset.to));

motion();
