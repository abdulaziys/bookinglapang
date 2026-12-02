// V35 ARENA — Supabase public client. Publishable key aman untuk frontend bila RLS aktif.
const SUPABASE_URL = "https://dvlxseerluercqqqgqmb.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_CqIcYbJgdNhLc8eogMeRpA_fWwUKi3f";
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const form = document.getElementById("bookingForm");
const dateInput = document.getElementById("bookingDate");
const timeInput = document.getElementById("bookingTime");
const durationInput = document.getElementById("bookingDuration");
const estimate = document.getElementById("bookingEstimate");
const messageBox = document.getElementById("bookingMessage");

const jakartaNow = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
const localToday = [
  jakartaNow.getFullYear(),
  String(jakartaNow.getMonth() + 1).padStart(2, "0"),
  String(jakartaNow.getDate()).padStart(2, "0")
].join("-");
dateInput.min = localToday;
dateInput.value = localToday;
dateInput.max = (() => {
  const d = new Date(jakartaNow);
  d.setDate(d.getDate() + 90);
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
})();
document.getElementById("year").textContent = new Date().getFullYear();

const rupiah = value => new Intl.NumberFormat("id-ID", {
  style: "currency", currency: "IDR", maximumFractionDigits: 0
}).format(value);

function updateEstimate() {
  const time = timeInput.value;
  const duration = Number(durationInput.value || 1);
  if (!time) {
    estimate.textContent = "Pilih jam untuk melihat estimasi harga.";
    return;
  }
  const [hour] = time.split(":").map(Number);
  const rate = hour >= 17 ? 300000 : 250000;
  const endHour = hour + duration;
  estimate.textContent = `Tarif ${hour >= 17 ? "malam" : "siang"}: ${rupiah(rate)}/jam · Total ${rupiah(rate * duration)}`;
  // Jam operasional 07.00–23.00 WIB.
  [...timeInput.options].forEach(option => {
    if (!option.value) return;
    const start = Number(option.value.split(":")[0]);
    option.disabled = start + duration > 23;
  });
  if (timeInput.selectedOptions[0]?.disabled) {
    timeInput.value = "";
    estimate.textContent = "Durasi tersebut melewati jam tutup 23.00. Pilih jam mulai lebih awal.";
  }
}
timeInput.addEventListener("change", updateEstimate);
durationInput.addEventListener("change", updateEstimate);
updateEstimate();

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

form.addEventListener("submit", async event => {
  event.preventDefault();
  const name = document.getElementById("customerName").value.trim();
  const phone = document.getElementById("customerPhone").value.trim();
  const date = dateInput.value;
  const time = timeInput.value;
  const duration = Number(durationInput.value);
  const notes = document.getElementById("bookingNotes").value.trim() || null;

  if (!name || !phone || !date || !time) {
    messageBox.textContent = "Lengkapi nama, nomor WhatsApp, tanggal, dan jam booking.";
    return;
  }
  const digits = phone.replace(/[^0-9]/g, "");
  if (digits.length < 9 || digits.length > 15) {
    messageBox.textContent = "Periksa kembali nomor WhatsApp (9–15 digit).";
    return;
  }

  const startHour = Number(time.split(":")[0]);
  if (startHour + duration > 23) {
    messageBox.textContent = "Jam selesai maksimal pukul 23.00 WIB.";
    return;
  }

  const rate = startHour >= 17 ? 300000 : 250000;
  const total = rate * duration;
  const submitButton = form.querySelector("button[type='submit']");
  submitButton.disabled = true;
  submitButton.textContent = "MENYIMPAN...";
  messageBox.textContent = "Sedang menyimpan booking ke database V35 ARENA...";

  try {
    const { data, error } = await supabaseClient.rpc("create_booking", {
      p_customer_name: name,
      p_customer_phone: digits,
      p_booking_date: date,
      p_start_time: time,
      p_duration_hours: duration,
      p_notes: notes
    });
    if (error) throw error;

    const booking = Array.isArray(data) ? data[0] : data;
    const bookingId = booking?.booking_id;
    const savedRate = Number(booking?.price_per_hour ?? rate);
    const savedTotal = Number(booking?.total_price ?? total);
    const dateLabel = new Date(date + "T00:00:00").toLocaleDateString("id-ID", {
      weekday: "long", day: "numeric", month: "long", year: "numeric"
    });
    messageBox.textContent = `Booking berhasil disimpan! Kode: ${bookingId}. ${dateLabel}, pukul ${time}, ${duration} jam. Total ${rupiah(savedTotal)}. Status: MENUNGGU KONFIRMASI. Slot ditahan 15 menit.`;
    messageBox.classList.add("booking-success");
    form.reset();
    dateInput.value = localToday;
    durationInput.value = "1";
    updateEstimate();
  } catch (error) {
    console.error("V35 booking error:", error);
    const raw = error?.message || "Terjadi kesalahan saat menyimpan booking.";
    messageBox.textContent = raw.includes("Jadwal tersebut sudah terisi")
      ? "Maaf, jadwal tersebut baru saja terisi. Silakan pilih jam lain."
      : raw;
    messageBox.classList.remove("booking-success");
  } finally {
    submitButton.disabled = false;
    submitButton.innerHTML = 'SIMPAN BOOKING <span>↗</span>';
  }
});
