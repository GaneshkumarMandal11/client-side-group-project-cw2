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
  selected = { name: card.dataset.name, rate: Number(card.dataset.rate) };
  $("#bookTitle").textContent = `Book ${selected.name}`;
  $("#b-from").min = today;
  $("#b-from").value = from.value;
  $("#b-to").value = to.value;
  $("#b-ok").hidden = true;
  $("#b-err").textContent = "";
  setError("b-name", "");
  setError("b-email", "");
  updateTotal();
  dlg.showModal();
});

["#b-close", "#b-cancel"].forEach((s) => $(s).addEventListener("click", () => dlg.close()));
dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
["#b-from", "#b-to"].forEach((s) => $(s).addEventListener("change", updateTotal));

$("#book-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const datesOk = dayCount($("#b-from").value, $("#b-to").value) >= 1;
  $("#b-err").textContent = datesOk ? "" : "The return date must be after the pick-up date.";
  const nameOk = setError("b-name", $("#b-name").value.trim() ? "" : "Enter your full name.");
  const emailOk = setError("b-email", validEmail($("#b-email").value.trim()) ? "" : "Enter a valid email address.");
  if (!(datesOk && nameOk && emailOk)) return;
  const code = "LG-" + Math.random().toString(36).slice(2, 8).toUpperCase();
  const ok = $("#b-ok");
  ok.textContent = `Booked. Your code is ${code}. This is a demo, so nothing was charged.`;
  ok.hidden = false;
});

// Contact form 
$("#contact-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const a = setError("c-name", $("#c-name").value.trim() ? "" : "Enter your name.");
  const b = setError("c-email", validEmail($("#c-email").value.trim()) ? "" : "Enter a valid email address.");
  const c = setError("c-msg", $("#c-msg").value.trim() ? "" : "Write a short message.");
  if (a && b && c) {
    $("#c-ok").hidden = false;
    e.target.reset();
  } else {
    $("#c-ok").hidden = true;
  }
});
