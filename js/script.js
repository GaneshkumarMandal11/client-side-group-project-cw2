// The vehicles live in index.html. This file only adds behaviour.

// Helpers
const $ = (s) => document.querySelector(s);
const fmt = (d) => d.toISOString().slice(0, 10);
const addDays = (iso, n) => fmt(new Date(new Date(iso).getTime() + n * 86400000));
const dayCount = (a, b) => Math.max(0, Math.round((new Date(b) - new Date(a)) / 86400000));
const validEmail = (v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);

function setError(inputId, message) {
  $("#" + inputId).classList.toggle("bad", !!message);
  $("#" + inputId + "-err").textContent = message;
  return !message;
}

// localStorage helpers
// Bookings and contact messages are saved in this browser only (nothing is sent to a server).
const BOOKINGS_KEY = "letsgo-bookings";
const MESSAGES_KEY = "letsgo-messages";
const BOOKING_PREFIX = "letsgo-booking-"; // each vehicle gets its own entry, e.g. letsgo-booking-luxury-saloon
const CUSTOMER_KEY = "letsgo-customer"; // last name and email used, so the form can be pre-filled
const DATES_KEY = "letsgo-dates";       // last pick-up and return dates chosen

function loadList(key) {
  try { return JSON.parse(localStorage.getItem(key)) || []; }
  catch (err) { return []; }
}
// The storage key is built from the vehicle name: "Luxury Saloon" -> "letsgo-booking-luxury-saloon"
function vehicleKey(name) {
  return BOOKING_PREFIX + String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
// All storage keys that hold vehicle bookings
function bookingKeys() {
  const keys = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(BOOKING_PREFIX)) keys.push(k);
    }
  } catch (err) { /* storage blocked */ }
  return keys;
}
// Every booking from every vehicle, oldest first
function loadAllBookings() {
  const all = [];
  bookingKeys().forEach((k) => all.push(...loadList(k)));
  return all.sort((a, b) => String(a.bookedAt || a.savedAt).localeCompare(String(b.bookedAt || b.savedAt)));
}

function loadObj(key) {
  try { return JSON.parse(localStorage.getItem(key)) || {}; }
  catch (err) { return {}; }
}
function saveObj(key, obj) {
  try { localStorage.setItem(key, JSON.stringify(obj)); return true; }
  catch (err) { return false; }
}
function saveList(key, list) {
  try { localStorage.setItem(key, JSON.stringify(list)); return true; }
  catch (err) { return false; } // storage full or blocked by the browser
}

//  Mobile menu
const nav = $("#nav"), burger = $("#burger");
burger.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  burger.setAttribute("aria-expanded", open);
});
$("#menu").addEventListener("click", (e) => {
  if (e.target.closest("a")) {
    nav.classList.remove("open");
    burger.setAttribute("aria-expanded", "false");
  }
});

// Filter the vehicle cards already in the HTML 
function setFilter(f) {
  document.querySelectorAll("#filters .chip").forEach((b) =>
    b.classList.toggle("active", b.dataset.filter === f));
  const radio = document.getElementById("t-" + f);
  if (radio) radio.checked = true;
  document.querySelectorAll(".vehicle").forEach((card) => {
    card.hidden = !(f === "all" || card.dataset.type === f);
  });
}

$("#filters").addEventListener("click", (e) => {
  const b = e.target.closest("[data-filter]");
  if (b) setFilter(b.dataset.filter);
});

// Search form
const today = fmt(new Date());
const from = $("#from"), to = $("#to");
from.min = today;
from.value = addDays(today, 1);
to.value = addDays(from.value, 1);
to.min = addDays(from.value, 1);

// Use the dates saved last time, if they are still in the future
const savedDates = loadObj(DATES_KEY);
if (savedDates.from && savedDates.to && savedDates.from >= today && savedDates.to > savedDates.from) {
  from.value = savedDates.from;
  to.value = savedDates.to;
  to.min = addDays(from.value, 1);
}
if (savedDates.location) $("#loc").value = savedDates.location;

from.addEventListener("change", () => {
  if (!from.value) return;
  to.min = addDays(from.value, 1);
  if (to.value <= from.value) to.value = addDays(from.value, 1);
});

$("#search").addEventListener("submit", (e) => {
  e.preventDefault();
  const err = $("#date-err");
  if (!from.value || !to.value || to.value <= from.value) {
    err.textContent = "Choose a return date after the pick-up date.";
    return;
  }
  err.textContent = "";
  saveObj(DATES_KEY, { from: from.value, to: to.value, location: $("#loc").value });
  setFilter(document.querySelector('input[name="type"]:checked').value);
  const n = dayCount(from.value, to.value);
  $("#result-note").textContent =
    `Available from ${$("#loc").value} for ${n} day${n > 1 ? "s" : ""}`;
  $("#fleet").scrollIntoView();
});

// Booking dialog 
const dlg = $("#bookModal");
let selected = null; // { name, rate } read from the clicked card

function updateTotal() {
  const n = dayCount($("#b-from").value, $("#b-to").value);
  $("#b-days").textContent = `${n} day${n === 1 ? "" : "s"} × £${selected.rate}`;
  $("#b-total").textContent = "£" + n * selected.rate;
}

$("#fleet-grid").addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  const card = btn && btn.closest(".vehicle");
  if (!card) return;
  selected = {
    name: card.dataset.name,
    type: card.dataset.type,
    rate: Number(card.dataset.rate),
    specs: card.querySelector(".specs").textContent.trim()
  };
  $("#bookTitle").textContent = `Book ${selected.name}`;
  $("#b-from").min = today;
  $("#b-from").value = from.value;
  $("#b-to").value = to.value;
  $("#b-ok").hidden = true;
  $("#b-err").textContent = "";
  alreadyBooked = false;
  $("#b-loc").textContent = `Pick-up location: ${$("#loc").value}`;
  const customer = loadObj(CUSTOMER_KEY);
  $("#b-name").value = customer.name || "";
  $("#b-email").value = customer.email || "";
  setError("b-name", "");
  setError("b-email", "");
  updateTotal();
  dlg.showModal();
});

["#b-close", "#b-cancel"].forEach((s) => $(s).addEventListener("click", () => dlg.close()));
dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
["#b-from", "#b-to"].forEach((s) => $(s).addEventListener("change", updateTotal));

let alreadyBooked = false; // stops a double click saving the same booking twice

$("#book-form").addEventListener("submit", (e) => {
  e.preventDefault();
  if (alreadyBooked) return;
  const datesOk = dayCount($("#b-from").value, $("#b-to").value) >= 1;
  $("#b-err").textContent = datesOk ? "" : "The return date must be after the pick-up date.";
  const nameOk = setError("b-name", $("#b-name").value.trim() ? "" : "Enter your full name.");
  const emailOk = setError("b-email", validEmail($("#b-email").value.trim()) ? "" : "Enter a valid email address.");
  if (!(datesOk && nameOk && emailOk)) return;

  const days = dayCount($("#b-from").value, $("#b-to").value);
  // Every detail of the booking is stored, so one person can keep many bookings.
  const booking = {
    id: Date.now() + "-" + Math.random().toString(36).slice(2, 7),
    code: "LG-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
    vehicle: selected.name,
    type: selected.type,
    specs: selected.specs,
    rate: selected.rate,
    location: $("#loc").value,
    from: $("#b-from").value,
    to: $("#b-to").value,
    days: days,
    total: days * selected.rate,
    name: $("#b-name").value.trim(),
    email: $("#b-email").value.trim(),
    status: "Confirmed",
    bookedAt: new Date().toISOString()
  };

  // Saved under the vehicle's own name (earlier bookings of it are kept)
  const vKey = vehicleKey(booking.vehicle);
  const list = loadList(vKey);
  list.push(booking);
  const saved = saveList(vKey, list);
  alreadyBooked = saved;
  saveObj(CUSTOMER_KEY, { name: booking.name, email: booking.email });
  saveObj(DATES_KEY, { from: booking.from, to: booking.to, location: booking.location });

  const ok = $("#b-ok");
  ok.textContent = saved
    ? `Booked. Your code is ${booking.code}. It is saved under My bookings. Close this window to book another vehicle. This is a demo, so nothing was charged.`
    : `Booked. Your code is ${booking.code}, but your browser would not let us save it.`;
  ok.hidden = false;
  renderBookings();
});

// Contact form 
$("#contact-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const a = setError("c-name", $("#c-name").value.trim() ? "" : "Enter your name.");
  const b = setError("c-email", validEmail($("#c-email").value.trim()) ? "" : "Enter a valid email address.");
  const c = setError("c-msg", $("#c-msg").value.trim() ? "" : "Write a short message.");
  if (a && b && c) {
    // Save the message in localStorage
    const messages = loadList(MESSAGES_KEY);
    messages.push({
      id: Date.now() + "-" + Math.random().toString(36).slice(2, 7),
      name: $("#c-name").value.trim(),
      email: $("#c-email").value.trim(),
      message: $("#c-msg").value.trim(),
      sentAt: new Date().toISOString()
    });
    const saved = saveList(MESSAGES_KEY, messages);
    $("#c-ok").textContent = saved
      ? "Message saved in this browser. This is a demo, so nothing was actually delivered."
      : "Message sent. This is a demo, so nothing was actually delivered.";
    $("#c-ok").hidden = false;
    e.target.reset();
  } else {
    $("#c-ok").hidden = true;
  }
});

// My bookings (reads localStorage)
function line(text) {
  const p = document.createElement("p");
  p.className = "specs";
  p.textContent = text;
  return p;
}

function renderBookings() {
  const list = loadAllBookings();
  const active = list.filter((b) => b.status !== "Cancelled");
  const spent = active.reduce((sum, b) => sum + (b.total || 0), 0);
  const box = $("#bk-list");
  box.textContent = "";
  $("#bk-note").textContent = list.length
    ? `${active.length} active booking${active.length === 1 ? "" : "s"} · total £${spent}` +
      (list.length > active.length ? ` · ${list.length - active.length} cancelled` : "")
    : "No bookings yet. Book a vehicle above and it will appear here. You can make as many bookings as you like.";
  $("#bk-clear").hidden = list.length === 0;

  // newest booking first
  list.slice().reverse().forEach((b) => {
    const cancelled = b.status === "Cancelled";
    const item = document.createElement("article");
    item.className = "bk-item" + (cancelled ? " cancelled" : "");

    const info = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = b.vehicle;
    const badge = document.createElement("span");
    badge.className = "badge" + (cancelled ? " off" : "");
    badge.textContent = b.status || "Confirmed";
    title.append(" ", badge);

    info.append(
      title,
      line(`${b.type === "bike" ? "Bike" : "Car"} · ${b.specs || ""} · £${b.rate || ""} / day`),
      line(`Pick-up: ${b.location || "-"}`),
      line(`${b.from} to ${b.to} · ${b.days} day${b.days === 1 ? "" : "s"} · total £${b.total}`),
      line(`${b.name} · ${b.email}`),
      line(`Code ${b.code} · booked ${new Date(b.bookedAt || b.savedAt).toLocaleString()}`)
    );

    item.append(info);
    if (!cancelled) {
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "btn btn-outline btn-sm";
      cancel.dataset.cancel = b.id || b.code;
      cancel.textContent = "Cancel";
      item.append(cancel);
    }
    box.append(item);
  });
}

$("#bk-list").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-cancel]");
  if (!btn) return;
  bookingKeys().forEach((k) => {
    const list = loadList(k);
    let changed = false;
    list.forEach((b) => {
      if ((b.id || b.code) === btn.dataset.cancel) {
        b.status = "Cancelled";
        b.cancelledAt = new Date().toISOString();
        changed = true;
      }
    });
    if (changed) saveList(k, list); // the record stays, marked as cancelled
  });
  renderBookings();
});

$("#bk-clear").addEventListener("click", () => {
  try { bookingKeys().forEach((k) => localStorage.removeItem(k)); } catch (err) { /* ignore */ }
  renderBookings();
});

// Move bookings saved by the older version (one shared list) into per-vehicle entries
(function migrateOldBookings() {
  const old = loadList(BOOKINGS_KEY);
  if (!old.length) return;
  old.forEach((b) => {
    const k = vehicleKey(b.vehicle);
    const list = loadList(k);
    list.push(b);
    saveList(k, list);
  });
  try { localStorage.removeItem(BOOKINGS_KEY); } catch (err) { /* ignore */ }
})();

renderBookings();
