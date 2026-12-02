// V35 ARENA — booking slot picker + Supabase
const SUPABASE_URL = "https://dvlxseerluercqqqgqmb.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_CqIcYbJgdNhLc8eogMeRpA_fWwUKi3f";
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const form = document.getElementById("bookingForm");
const dateInput = document.getElementById("bookingDate");
const timeInput = document.getElementById("bookingTime");
const durationInput = document.getElementById("bookingDuration");
const estimate = document.getElementById("bookingEstimate");
const messageBox = document.getElementById("bookingMessage");
const slotsContainer = document.getElementById("bookingSlots");
const slotMessage = document.getElementById("slotMessage");
const slotDateLabel = document.getElementById("slotDateLabel");
const paymentStep=document.getElementById("paymentStep");
let activeDraft=null;

const jakartaNow = () => new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
const dateString = d => [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
const localToday = dateString(jakartaNow());
dateInput.min = localToday;
dateInput.value = localToday;
dateInput.max = (() => { const d=jakartaNow(); d.setDate(d.getDate()+90); return dateString(d); })();
 // Pastikan setiap tombol slot memiliki opsi yang valid pada select tersembunyi.
 for(let hour=7;hour<=22;hour++){
   const option=document.createElement("option");
   option.value=String(hour).padStart(2,"0")+":00";
   option.textContent=option.value;
   timeInput.appendChild(option);
 }
document.getElementById("year").textContent = new Date().getFullYear();

const rupiah = value => new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(value);
let bookedSlots = [];
let slotsLoaded = false;
let selectedTime = "";
let loadingSlots = false;
let slotRequestId = 0;
const bookingSubmitButton = form.querySelector("button[type='submit']");
const refreshSlotsButton = document.getElementById("refreshSlots");

function overlaps(startA,endA,startB,endB){return startA<endB && endA>startB;}
function isPastSlot(hour){
 const now=jakartaNow(), selected=dateInput.value;
 if(selected!==dateString(now)) return false;
 return hour*60 <= now.getHours()*60+now.getMinutes();
}
function slotIsBooked(hour,duration){
 const start=hour*60,end=start+duration*60;
 return bookedSlots.some(row=>{
   const [h,m]=String(row.start_time).slice(0,5).split(":").map(Number);
   return overlaps(start,end,h*60+m,(h*60+m)+Number(row.duration_hours)*60);
 });
}
function updateEstimate(){
 const time=timeInput.value,duration=Number(durationInput.value||1);
 if(!time){estimate.textContent="Pilih jam tersedia untuk melihat estimasi harga.";return;}
 const hour=Number(time.split(":")[0]),rate=hour>=17?300000:250000;
 estimate.textContent=`Jadwal dipilih: ${time} · Durasi: ${duration} jam · Tarif ${hour>=17?"malam":"siang"}: ${rupiah(rate)}/jam · Total ${rupiah(rate*duration)}`;
}
function renderSlots(){
 if(!slotsContainer)return;
 const duration=Number(durationInput.value||1);
 const selected=selectedTime || timeInput.value;
 slotsContainer.innerHTML="";
 for(let hour=7;hour<=22;hour++){
   const value=String(hour).padStart(2,"0")+":00";
   const button=document.createElement("button");
   button.type="button";
   button.className="time-slot";
   button.textContent=value;
   button.dataset.time=value;
   const booked=slotIsBooked(hour,duration);
   const past=isPastSlot(hour);
   const beyond=hour+duration>23;
   if(booked){
     button.classList.add("booked");button.disabled=true;
     button.innerHTML=value+"<small>BOOKED</small>";
     button.setAttribute("aria-label",value+" sudah dibooking");
   }else if(past||beyond||!slotsLoaded){
     button.classList.add("unavailable");button.disabled=true;
     button.innerHTML=value+"<small>"+(past?"LEWAT":beyond?"TUTUP": "MEMUAT")+"</small>";
   }else{
     button.classList.add("available");button.innerHTML=value+"<small>TERSEDIA</small>";
     button.setAttribute("aria-label",value+" tersedia");
     if(selected===value)button.classList.add("selected");
   }
   slotsContainer.appendChild(button);
 }
 slotDateLabel.textContent=dateInput.value?new Date(dateInput.value+"T00:00:00").toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"}):"Pilih tanggal terlebih dahulu";
}
async function loadBookedSlots({resetSelection=false}={}){
 const date=dateInput.value;
 if(!date)return;
 const requestId=++slotRequestId;
 loadingSlots=true;slotsLoaded=false;
 if(resetSelection){selectedTime="";timeInput.value="";}
 slotMessage.textContent="Memuat jadwal dari V35 ARENA...";
 if(refreshSlotsButton){refreshSlotsButton.disabled=true;refreshSlotsButton.textContent="MEMUAT...";}
 if(bookingSubmitButton)bookingSubmitButton.disabled=true;
 renderSlots();updateEstimate();
 const {data,error}=await supabaseClient.rpc("get_booked_slots",{p_booking_date:date});
 // Abaikan respons lama jika pelanggan sudah mengganti tanggal atau memuat ulang jadwal.
 if(requestId!==slotRequestId)return;
 loadingSlots=false;
 if(refreshSlotsButton){refreshSlotsButton.disabled=false;refreshSlotsButton.textContent="↻ PERBARUI";}
 if(bookingSubmitButton)bookingSubmitButton.disabled=false;
 if(error){
   bookedSlots=[];slotsLoaded=false;
   slotMessage.textContent="Jadwal gagal dimuat. Periksa koneksi, lalu tekan PERBARUI JADWAL.";
   console.error("V35 slot availability error:",error);
   renderSlots();return;
 }
 bookedSlots=data||[];slotsLoaded=true;
 if(selectedTime){
   const selectedHour=Number(selectedTime.slice(0,2));
   if(slotIsBooked(selectedHour,Number(durationInput.value||1))||selectedHour+Number(durationInput.value||1)>23){
     selectedTime="";timeInput.value="";
     slotMessage.textContent="Jadwal yang tadi dipilih sudah tidak tersedia. Silakan pilih jam lain.";
   }else{
     slotMessage.textContent="Jadwal berhasil diperbarui. Pilihan jam Anda masih tersedia.";
   }
 }else{
   slotMessage.textContent=bookedSlots.length?"Jam merah sudah dipesan atau sedang menunggu konfirmasi. Pilih jam hijau yang tersedia.":"Belum ada booking pada tanggal ini. Semua jam yang memenuhi durasi tersedia.";
 }
 renderSlots();updateEstimate();
}
// Delegated click handler: reliable on mobile and after every slot re-render.
slotsContainer.addEventListener("click",(event)=>{
 const button=event.target.closest("button.time-slot");
 if(!button || button.disabled || !button.classList.contains("available")) return;
 selectedTime=button.dataset.time || "";
 timeInput.value=selectedTime;
 renderSlots();
 updateEstimate();
});
dateInput.addEventListener("change",()=>loadBookedSlots({resetSelection:true}));
if(refreshSlotsButton)refreshSlotsButton.addEventListener("click",()=>loadBookedSlots());
durationInput.addEventListener("change",()=>{
 if(timeInput.value){
   const hour=Number(timeInput.value.split(":")[0]);
   if(slotIsBooked(hour,Number(durationInput.value))||hour+Number(durationInput.value)>23){timeInput.value="";selectedTime="";}
 }
 renderSlots();updateEstimate();
});

const toggle=document.querySelector(".nav-toggle");
const nav=document.querySelector(".nav-links");
toggle.addEventListener("click",()=>{
 const open=nav.classList.toggle("open");toggle.setAttribute("aria-expanded",String(open));
});
nav.querySelectorAll("a").forEach(link=>link.addEventListener("click",()=>{
 nav.classList.remove("open");toggle.setAttribute("aria-expanded","false");
}));

form.addEventListener("submit",async event=>{
 event.preventDefault();
 const name=document.getElementById("customerName").value.trim();
 const phone=document.getElementById("customerPhone").value.trim();
 const date=dateInput.value,time=selectedTime||timeInput.value,duration=Number(durationInput.value);
 const notes=document.getElementById("bookingNotes").value.trim()||null;
 if(!name||!phone||!date||!time){messageBox.textContent="Lengkapi nama, nomor WhatsApp, tanggal, dan pilih jam yang tersedia.";return;}
 if(!slotsLoaded||loadingSlots){messageBox.textContent="Jadwal belum siap. Tunggu sampai jadwal selesai dimuat, lalu coba lagi.";return;}
 const digits=phone.replace(/[^0-9]/g,"");
 if(digits.length<9||digits.length>15){messageBox.textContent="Periksa kembali nomor WhatsApp (9–15 digit).";return;}
 const startHour=Number(time.split(":")[0]);
 if(startHour+duration>23||slotIsBooked(startHour,duration)){messageBox.textContent="Jadwal tersebut sudah tidak tersedia. Silakan pilih jam lain.";await loadBookedSlots();return;}
 const rate=startHour>=17?300000:250000,total=rate*duration;
 const submitButton=bookingSubmitButton;
 submitButton.disabled=true;submitButton.textContent="MENYIAPKAN PEMBAYARAN...";
 messageBox.textContent="Menyimpan data booking dan menahan jadwal sementara...";
 try{
   const {data,error}=await supabaseClient.rpc("create_booking",{
     p_customer_name:name,p_customer_phone:digits,p_booking_date:date,
     p_start_time:time,p_duration_hours:duration,p_notes:notes
   });
   if(error)throw error;
   const booking=Array.isArray(data)?data[0]:data;
   if(!booking?.booking_id)throw new Error("Kode booking tidak diterima dari server.");
   const bookingCode=booking.booking_code||booking.booking_id;
   const savedTotal=Number(booking.total_price??total);
   const dp=Math.ceil(savedTotal*0.30);
   activeDraft={bookingId:booking.booking_id,bookingCode,phone:digits,dp,total:savedTotal};
   document.getElementById("draftBookingCode").textContent=bookingCode;
   document.getElementById("draftDpAmount").textContent=rupiah(dp);
   document.getElementById("draftTotalAmount").textContent="Total sewa: "+rupiah(savedTotal);
   paymentStep.hidden=false;form.hidden=true;messageBox.classList.remove("booking-success");
   paymentStep.scrollIntoView({behavior:"smooth",block:"start"});
   await loadBookedSlots();
 }catch(error){
   console.error("V35 booking error:",error);
   const raw=error?.message||"Terjadi kesalahan saat menyimpan booking.";
   messageBox.textContent=raw.includes("Jadwal tersebut sudah terisi")?"Maaf, jadwal tersebut baru saja terisi. Silakan pilih jam lain.":raw;
   messageBox.classList.remove("booking-success");
   await loadBookedSlots();
 }finally{
   submitButton.disabled=false;submitButton.innerHTML='LANJUT KE PEMBAYARAN DP <span>↗</span>';
 }
});

document.getElementById("copyDraftCode").addEventListener("click",async()=>{
 if(!activeDraft)return;
 try{await navigator.clipboard.writeText(activeDraft.bookingCode);document.getElementById("copyDraftCode").textContent="TERSALIN ✓";}
 catch{const t=document.createElement("textarea");t.value=activeDraft.bookingCode;document.body.appendChild(t);t.select();document.execCommand("copy");t.remove();document.getElementById("copyDraftCode").textContent="TERSALIN ✓";}
});

document.getElementById("paymentProofForm").addEventListener("submit",async event=>{
 event.preventDefault();
 const msg=document.getElementById("paymentProofMessage"),file=document.getElementById("paymentProofFile").files[0],btn=document.getElementById("sendProofButton");
 if(!activeDraft){msg.textContent="Sesi booking tidak ditemukan. Silakan buat booking kembali.";return;}
 if(!file){msg.textContent="Pilih foto bukti pembayaran terlebih dahulu.";return;}
 if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5*1024*1024){msg.textContent="File harus JPG, PNG, atau WEBP maksimal 5 MB.";return;}
 const data=new FormData();data.append("booking_id",activeDraft.bookingId);data.append("phone",activeDraft.phone);data.append("proof",file);
 btn.disabled=true;btn.textContent="MENGIRIM BUKTI...";msg.textContent="Mengunggah bukti pembayaran ke sistem...";
 try{
   const response=await fetch(SUPABASE_URL+"/functions/v1/submit-payment-proof",{method:"POST",headers:{apikey:SUPABASE_PUBLISHABLE_KEY},body:data});
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||"Bukti pembayaran gagal dikirim.");
   const code=activeDraft.bookingCode;
   paymentStep.innerHTML='<div class="payment-complete"><span class="section-kicker">STEP 03 / SELESAI DIKIRIM</span><h3>BUKTI <em>TERKIRIM.</em></h3><p>'+result.message+'</p><div class="payment-summary"><div><small>KODE BOOKING</small><strong id="sentBookingCode"></strong></div><button type="button" id="copySentCode" class="copy-code-btn">SALIN KODE</button></div><a class="btn btn-dark" href="riwayat.html?kode='+encodeURIComponent(code)+'">LIHAT STRUK BOOKING ↗</a><p class="form-note">Admin akan memeriksa bukti pembayaran. Status booking berubah menjadi terkonfirmasi setelah DP disetujui.</p></div>';
   document.getElementById("sentBookingCode").textContent=code;
   document.getElementById("copySentCode").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(code);document.getElementById("copySentCode").textContent="TERSALIN ✓";}catch{document.getElementById("copySentCode").textContent=code;}});
 }catch(error){console.error("V35 payment proof error:",error);msg.textContent=error.message||"Bukti pembayaran gagal dikirim.";}
 finally{btn.disabled=false;btn.innerHTML='KIRIM BUKTI KE ADMIN <span>↗</span>';}
});

renderSlots();updateEstimate();loadBookedSlots({resetSelection:true});
