import { boot } from "../js/backend.js";
await boot();

chrome("rules");
footer();
$(".orn-slot").outerHTML = ORN.replace('class="orn"', 'class="orn center"');

$("#schedTable").innerHTML = `
  <thead><tr><th>Activity</th>${CANTEENS.map((c) => `<th>${c.name}<br><small style="opacity:.7;letter-spacing:0;text-transform:none">${c.kind}</small></th>`).join("")}</tr></thead>
  <tbody>
    <tr><td><b>Start time</b></td>${CANTEENS.map(() => "<td>8:00 – 10:00 AM</td>").join("")}</tr>
    <tr><td><b>Order time</b></td>${CANTEENS.map(() => "<td>8:00 – 10:00 AM</td>").join("")}</tr>
    <tr><td><b>Food / cake received</b></td>${CANTEENS.map((c) => `<td>${c.windows.lunch.pickup}</td>`).join("")}</tr>
    <tr><td><b>Evening time</b></td>${CANTEENS.map((c) => `<td>${c.evening}</td>`).join("")}</tr>
    <tr><td><b>Snacks</b></td>${CANTEENS.map((c) => `<td>${c.snacksNote}</td>`).join("")}</tr>
    <tr><td><b>Payment method</b></td>${CANTEENS.map((c) => `<td>${c.paymentNote}</td>`).join("")}</tr>
  </tbody>`;

// highlight the section in view
const links = $$(".rules-nav a");
const io = new IntersectionObserver((ents) => ents.forEach((e) => {
  if (e.isIntersecting) links.forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + e.target.id));
}), { rootMargin: "-40% 0px -55% 0px" });
$$(".rule-sec").forEach((s) => io.observe(s));

motion();
