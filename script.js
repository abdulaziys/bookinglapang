const WHATSAPP_NUMBER = "6281234567890"; // Ganti dengan nomor WhatsApp admin, format internasional tanpa tanda +
const form = document.getElementById("bookingForm");
const dateInput = document.getElementById("bookingDate");
const today = new Date();
const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0,10);
dateInput.min = localToday;
dateInput.value = localToday;
document.getElementById("year").textContent = new Date().getFullYear();

const toggle = document.querySelector(".nav-toggle");
const nav = document.querySelector(".nav-links");
toggle.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  toggle.setAttribute("aria-expanded", String(open));
});
nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
  nav.classList.remove("open");
  toggle.setAttribute("aria-expanded", "false");
}));

form.addEventListener("submit", event => {
  event.preventDefault();
  const name = document.getElementById("customerName").value.trim();
  const date = dateInput.value;
  const time = document.getElementById("bookingTime").value;
  const duration = document.getElementById("bookingDuration").value;
  if (!name || !date || !time) {
    alert("Lengkapi nama, tanggal, dan jam booking terlebih dahulu.");
    return;
  }
  const formattedDate = new Date(date + "T00:00:00").toLocaleDateString("id-ID", {
    weekday: "long", day: "numeric", month: "long", year: "numeric"
  });
  const message = [
    "Halo Admin V35 Arena, saya ingin booking lapangan mini soccer.",
    "",
    "Nama: " + name,
    "Tanggal: " + formattedDate,
    "Jam mulai: " + time,
    "Durasi: " + duration + " jam",
    "",
    "Mohon cek ketersediaan jadwal dan konfirmasi harga. Terima kasih."
  ].join("\n");
  if (WHATSAPP_NUMBER === "6281234567890") {
    alert("Website masih menggunakan nomor WhatsApp contoh. Ganti WHATSAPP_NUMBER di file script.js dengan nomor admin V35 Arena sebelum digunakan.");
    return;
  }
  window.open("https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(message), "_blank", "noopener");
});
