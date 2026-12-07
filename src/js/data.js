/* ==========================================================================
   VCW Smart Canteen — static data
   Three outlets, their schedules, payment rules and menus.
   ========================================================================== */

const COLLEGE = {
  name: "Vellalar College for Women",
  short: "VCW",
  tagline: "Autonomous · Affiliated to Bharathiar University · NAAC ‘A+’",
  product: "Smart Canteen",
};

/* Minutes since midnight helpers are in core.js — times here are "HH:MM" (24h). */
const CATEGORIES = [
  { id: "breakfast", label: "Breakfast", note: "Order 8:00 – 10:00 AM", icon: "sunrise" },
  { id: "lunch", label: "Lunch", note: "Pre-order 8:00 – 10:00 AM", icon: "sun" },
  { id: "snacks", label: "Snacks", note: "Anytime in service hours", icon: "cup" },
];

const CANTEENS = [
  {
    id: "annapoorna",
    code: "AN",
    name: "Annapoorna Canteen",
    kind: "Main Canteen",
    place: "Main Block · Ground Floor",
    blurb: "Traditional South Indian breakfasts and full meals served on time, every day.",
    payments: ["gpay"],
    paymentNote: "Online payment (GPay) only",
    hours: { open: "08:00", close: "17:00" },
    windows: {
      breakfast: { order: ["08:00", "10:00"], pickup: "8:00 – 10:00 AM", pickupAt: null },
      lunch: { order: ["08:00", "10:00"], pickup: "1:00 PM", pickupAt: "13:00" },
      snacks: { order: ["08:00", "17:00"], pickup: "Anytime till 5:00 PM", pickupAt: null },
    },
    evening: "4:00 – 5:00 PM",
    snacksNote: "Snacks available anytime",
    accent: "#0f6b3a",
  },
  {
    id: "kaveri",
    code: "KV",
    name: "Kaveri Kitchen",
    kind: "Live Kitchen",
    place: "Hostel Lane · Near Auditorium",
    blurb: "Hot, made-on-the-spot lunches. Pay online or with cash when you collect.",
    payments: ["gpay", "cash"],
    paymentNote: "GPay or Cash at pickup",
    hours: { open: "08:00", close: "17:00" },
    windows: {
      breakfast: { order: ["08:00", "10:00"], pickup: "8:00 – 10:00 AM", pickupAt: null },
      lunch: { order: ["08:00", "10:00"], pickup: "1:00 PM · prepared on the spot", pickupAt: "13:00" },
      snacks: { order: ["08:00", "17:00"], pickup: "Anytime till 5:00 PM", pickupAt: null },
    },
    evening: "4:00 – 5:00 PM (only)",
    snacksNote: "Snacks available anytime",
    accent: "#8a5a17",
  },
  {
    id: "madhuram",
    code: "MB",
    name: "Madhuram Bakery",
    kind: "Bake House",
    place: "Science Block · Courtyard",
    blurb: "Fresh breads, puffs, cakes and cupcakes baked through the day.",
    payments: ["gpay"],
    paymentNote: "Online payment (GPay) only",
    hours: { open: "08:00", close: "17:00" },
    windows: {
      breakfast: { order: ["08:00", "10:00"], pickup: "8:00 – 10:00 AM", pickupAt: null },
      lunch: { order: ["08:00", "10:00"], pickup: "12:45 PM", pickupAt: "12:45" },
      snacks: { order: ["08:00", "17:00"], pickup: "Anytime · cakes 4 – 5 PM", pickupAt: null },
    },
    evening: "4:00 – 5:00 PM",
    snacksNote: "Cakes & cupcakes",
    accent: "#9a3b52",
  },
];

/* img = file in assets/img/food (without extension). veg is always true — VCW campus is vegetarian. */
const MENU = [
  // ───────── Annapoorna Canteen ─────────
  { id: "an-idli", canteen: "annapoorna", cat: "breakfast", name: "Idli Sambar", desc: "Three soft idlis, sambar, coconut & tomato chutney", price: 25, img: "idli", tag: "Bestseller" },
  { id: "an-dosa", canteen: "annapoorna", cat: "breakfast", name: "Masala Dosa", desc: "Crisp golden dosa with potato masala", price: 40, img: "dosa" },
  { id: "an-pongal", canteen: "annapoorna", cat: "breakfast", name: "Ven Pongal", desc: "Ghee pongal with pepper, cashew & sambar", price: 35, img: "pongal" },
  { id: "an-poori", canteen: "annapoorna", cat: "breakfast", name: "Poori Masala", desc: "Two puffed pooris with potato masala", price: 35, img: "poori" },
  { id: "an-vada", canteen: "annapoorna", cat: "breakfast", name: "Medu Vada (2 pcs)", desc: "Crunchy outside, fluffy inside", price: 20, img: "vada" },

  { id: "an-meals", canteen: "annapoorna", cat: "lunch", name: "South Indian Meals", desc: "Rice, sambar, rasam, poriyal, kootu, curd, appalam", price: 60, img: "meals", tag: "Full meal" },
  { id: "an-sambar", canteen: "annapoorna", cat: "lunch", name: "Sambar Rice", desc: "Comforting sambar rice with potato fry", price: 35, img: "sambar_rice" },
  { id: "an-curd", canteen: "annapoorna", cat: "lunch", name: "Curd Rice", desc: "Tempered curd rice with pickle", price: 30, img: "curd_rice" },
  { id: "an-lemon", canteen: "annapoorna", cat: "lunch", name: "Lemon Rice", desc: "Tangy lemon rice, peanuts & curry leaves", price: 30, img: "lemon_rice" },
  { id: "an-biryani", canteen: "annapoorna", cat: "lunch", name: "Veg Biryani", desc: "Fragrant seeraga samba biryani with raita", price: 60, img: "biryani", tag: "Popular" },

  { id: "an-samosa", canteen: "annapoorna", cat: "snacks", name: "Samosa (2 pcs)", desc: "Spiced potato filling, mint chutney", price: 20, img: "samosa" },
  { id: "an-bajji", canteen: "annapoorna", cat: "snacks", name: "Vazhakkai Bajji", desc: "Raw banana fritters, 3 pcs", price: 15, img: "bajji" },
  { id: "an-sundal", canteen: "annapoorna", cat: "snacks", name: "Chana Sundal", desc: "Chickpeas tossed with coconut & mustard", price: 20, img: "sundal" },
  { id: "an-kesari", canteen: "annapoorna", cat: "snacks", name: "Rava Kesari", desc: "Saffron semolina sweet with ghee", price: 20, img: "kesari" },
  { id: "an-coffee", canteen: "annapoorna", cat: "snacks", name: "Filter Coffee", desc: "Strong decoction, frothy milk", price: 15, img: "coffee", tag: "Bestseller" },
  { id: "an-tea", canteen: "annapoorna", cat: "snacks", name: "Masala Tea", desc: "Ginger-cardamom chai", price: 12, img: "tea" },

  // ───────── Kaveri Kitchen ─────────
  { id: "kv-upma", canteen: "kaveri", cat: "breakfast", name: "Rava Upma", desc: "Soft upma with coconut chutney", price: 25, img: "upma" },
  { id: "kv-idli", canteen: "kaveri", cat: "breakfast", name: "Mini Idli Sambar", desc: "14 mini idlis soaked in sambar", price: 30, img: "idli" },
  { id: "kv-poori", canteen: "kaveri", cat: "breakfast", name: "Poori Kizhangu", desc: "Two pooris with potato kizhangu", price: 35, img: "poori" },
  { id: "kv-dosa", canteen: "kaveri", cat: "breakfast", name: "Ghee Roast Dosa", desc: "Paper-thin roast with ghee", price: 45, img: "dosa", tag: "Chef’s pick" },

  { id: "kv-friedrice", canteen: "kaveri", cat: "lunch", name: "Veg Fried Rice", desc: "Wok-tossed rice with fresh vegetables", price: 55, img: "fried_rice", tag: "Made live" },
  { id: "kv-noodles", canteen: "kaveri", cat: "lunch", name: "Veg Hakka Noodles", desc: "Street-style noodles, spring onion", price: 55, img: "noodles" },
  { id: "kv-parotta", canteen: "kaveri", cat: "lunch", name: "Parotta & Kurma", desc: "Two layered parottas, veg kurma", price: 45, img: "parotta", tag: "Popular" },
  { id: "kv-chapati", canteen: "kaveri", cat: "lunch", name: "Chapati & Kurma", desc: "Three chapatis with veg kurma", price: 40, img: "chapati" },
  { id: "kv-biryani", canteen: "kaveri", cat: "lunch", name: "Mushroom Biryani", desc: "Dum biryani with onion raita", price: 65, img: "biryani" },

  { id: "kv-panipuri", canteen: "kaveri", cat: "snacks", name: "Pani Puri", desc: "6 puris, tangy pani, sweet chutney", price: 30, img: "pani_puri", tag: "Evening" },
  { id: "kv-bonda", canteen: "kaveri", cat: "snacks", name: "Potato Bonda (2 pcs)", desc: "Golden fried, served hot", price: 15, img: "bonda" },
  { id: "kv-samosa", canteen: "kaveri", cat: "snacks", name: "Onion Samosa (4 pcs)", desc: "Mini crisp samosas", price: 20, img: "samosa" },
  { id: "kv-juice", canteen: "kaveri", cat: "snacks", name: "Fresh Lime Juice", desc: "Sweet & salt, chilled", price: 20, img: "juice" },
  { id: "kv-tea", canteen: "kaveri", cat: "snacks", name: "Ginger Tea", desc: "Freshly brewed", price: 12, img: "tea" },

  // ───────── Madhuram Bakery ─────────
  { id: "mb-sandwich", canteen: "madhuram", cat: "breakfast", name: "Veg Grilled Sandwich", desc: "Cucumber, tomato, cheese, mint mayo", price: 40, img: "sandwich" },
  { id: "mb-bun", canteen: "madhuram", cat: "breakfast", name: "Bun Butter Jam", desc: "Soft milk bun, butter & mixed-fruit jam", price: 25, img: "bun" },
  { id: "mb-croissant", canteen: "madhuram", cat: "breakfast", name: "Butter Croissant", desc: "Flaky, baked this morning", price: 45, img: "croissant", tag: "Fresh" },
  { id: "mb-bread", canteen: "madhuram", cat: "breakfast", name: "Milk Bread Loaf", desc: "400 g, sliced", price: 40, img: "bread" },

  { id: "mb-puff", canteen: "madhuram", cat: "lunch", name: "Veg Puff (2 pcs)", desc: "Spiced vegetable puff pastry", price: 40, img: "puff", tag: "Bestseller" },
  { id: "mb-pizza", canteen: "madhuram", cat: "lunch", name: "Veg Pizza Slice", desc: "Capsicum, corn, onion, mozzarella", price: 60, img: "pizza" },
  { id: "mb-burger", canteen: "madhuram", cat: "lunch", name: "Veg Burger", desc: "Crisp patty, lettuce, house sauce", price: 50, img: "burger" },
  { id: "mb-cake", canteen: "madhuram", cat: "lunch", name: "Black Forest Cake ½ kg", desc: "Pre-order · ready 12:45 PM", price: 320, img: "cake", tag: "Pre-order" },

  { id: "mb-cupcake", canteen: "madhuram", cat: "snacks", name: "Cupcakes (2 pcs)", desc: "Vanilla & chocolate, buttercream", price: 60, img: "cupcake", tag: "Evening" },
  { id: "mb-brownie", canteen: "madhuram", cat: "snacks", name: "Chocolate Brownie", desc: "Fudgy, dark chocolate", price: 45, img: "brownie" },
  { id: "mb-cookies", canteen: "madhuram", cat: "snacks", name: "Butter Cookies (6 pcs)", desc: "Melt-in-mouth, baked daily", price: 30, img: "cookies" },
  { id: "mb-plum", canteen: "madhuram", cat: "snacks", name: "Plum Cake Slice", desc: "Rich fruit cake", price: 30, img: "plum_cake" },
  { id: "mb-donut", canteen: "madhuram", cat: "snacks", name: "Chocolate Doughnut", desc: "Glazed with chocolate", price: 40, img: "donut" },
  { id: "mb-coldcoffee", canteen: "madhuram", cat: "snacks", name: "Cold Coffee", desc: "Chilled, lightly sweet", price: 45, img: "cold_coffee" },
];

/* Order lifecycle */
const STATUS = {
  placed: { label: "Order placed", short: "New", step: 0 },
  preparing: { label: "Being prepared", short: "Preparing", step: 1 },
  ready: { label: "Ready for pickup", short: "Ready", step: 2 },
  collected: { label: "Collected", short: "Done", step: 3 },
  cancelled: { label: "Cancelled", short: "Cancelled", step: -1 },
};
const STATUS_FLOW = ["placed", "preparing", "ready", "collected"];

/* Names used only to seed demo orders. */
const DEMO_STUDENTS = [
  ["23UCS014", "Priya S"], ["23UBC102", "Divya R"], ["22UMA031", "Keerthana M"], ["24UCO077", "Harini K"],
  ["23UPH019", "Nandhini P"], ["22UEN045", "Sowmiya V"], ["24UCS120", "Abinaya T"], ["23UCH008", "Kavya L"],
  ["22UBT066", "Swetha G"], ["24UMA010", "Janani B"], ["23UCO091", "Monisha A"], ["22UCS073", "Yamini D"],
];

Object.assign(window, { COLLEGE, CATEGORIES, CANTEENS, MENU, STATUS, STATUS_FLOW, DEMO_STUDENTS });
