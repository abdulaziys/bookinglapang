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
let bookingInProgress=false;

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
const calendarDays=document.getElementById("calendarDays"),calendarMonthLabel=document.getElementById("calendarMonthLabel"),calendarStatus=document.getElementById("calendarStatus"),calendarPrev=document.getElementById("calendarPrev"),calendarNext=document.getElementById("calendarNext");
let calendarMonth=new Date(jakartaNow().getFullYear(),jakartaNow().getMonth(),1),calendarRequestId=0,calendarAvailability=new Map();

function renderCalendar(){
 if(!calendarDays)return;
 const y=calendarMonth.getFullYear(),m=calendarMonth.getMonth(),today=jakartaNow();today.setHours(0,0,0,0);
 const todayKey=dateString(today),maxDate=new Date(today);maxDate.setDate(maxDate.getDate()+90);const maxKey=dateString(maxDate);
 calendarMonthLabel.textContent=calendarMonth.toLocaleDateString("id-ID",{month:"long",year:"numeric"});
 calendarPrev.disabled=dateString(new Date(y,m,0))<todayKey;calendarNext.disabled=dateString(new Date(y,m+1,1))>maxKey;
 calendarDays.innerHTML="";
 for(let i=0;i<new Date(y,m,1).getDay();i++){const e=document.createElement("span");e.className="calendar-empty";calendarDays.appendChild(e);}
 for(let d=1;d<=new Date(y,m+1,0).getDate();d++){
  const key=dateString(new Date(y,m,d)),count=calendarAvailability.get(key),b=document.createElement("button");b.type="button";b.className="calendar-day";b.textContent=d;b.dataset.date=key;
  if(key<todayKey||key>maxKey){b.disabled=true;b.classList.add("out-range");}
  else if(count===undefined){b.disabled=true;b.classList.add("checking");}
  else if(count===0){b.disabled=true;b.classList.add("full");b.setAttribute("aria-label",d+" penuh");}
  else{b.classList.add("has-slots");b.setAttribute("aria-label",d+" tersedia, "+count+" slot awal kosong");}
  if(key===dateInput.value){b.classList.add("chosen");b.setAttribute("aria-pressed","true");}else{b.setAttribute("aria-pressed","false");}calendarDays.appendChild(b);
 }
}
async function loadCalendar(){
 const request=++calendarRequestId,y=calendarMonth.getFullYear(),m=calendarMonth.getMonth(),start=new Date(y,m,1),days=new Date(y,m+1,0).getDate();
 calendarAvailability=new Map();renderCalendar();calendarStatus.textContent="Memuat ketersediaan tanggal...";
 const {data,error}=await supabaseClient.rpc("get_booking_calendar",{p_start_date:dateString(start),p_days:days});
 if(request!==calendarRequestId)return;
 if(error){calendarStatus.textContent="Status kalender tidak dapat dimuat. Gunakan kolom tanggal sebagai alternatif.";console.error("V35 calendar error:",error);return;}
 (data||[]).forEach(r=>calendarAvailability.set(String(r.booking_date).slice(0,10),Number(r.available_slots)));
 calendarStatus.textContent="Pilih tanggal tersedia. Jam dan durasi akan diperiksa kembali setelah tanggal dipilih.";renderCalendar();
}
calendarDays.addEventListener("click",e=>{const b=e.target.closest("button[data-date]");if(!b||b.disabled)return;dateInput.value=b.dataset.date;dateInput.dispatchEvent(new Event("change",{bubbles:true}));renderCalendar();});
calendarPrev.addEventListener("click",()=>{if(calendarPrev.disabled)return;calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()-1,1);loadCalendar();});
calendarNext.addEventListener("click",()=>{if(calendarNext.disabled)return;calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,1);loadCalendar();});
dateInput.addEventListener("change",()=>{
 if(dateInput.value){const picked=new Date(dateInput.value+"T00:00:00");if(!Number.isNaN(picked.getTime())&&(picked.getFullYear()!==calendarMonth.getFullYear()||picked.getMonth()!==calendarMonth.getMonth())){calendarMonth=new Date(picked.getFullYear(),picked.getMonth(),1);loadCalendar();}}
 renderCalendar();
});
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
     const blocked=bookedSlots.some(row=>row.booking_status==="blocked"&&overlaps(hour*60,(hour+duration)*60,Number(String(row.start_time).slice(0,2))*60,Number(String(row.start_time).slice(0,2))*60+Number(row.duration_hours)*60));
     button.classList.add("booked");button.disabled=true;
     button.innerHTML=value+"<small>"+(blocked?"DITUTUP":"BOOKED")+"</small>";
     button.setAttribute("aria-label",value+(blocked?" ditutup admin":" sudah dibooking"));
   }else if(past||beyond||!slotsLoaded){
     button.classList.add("unavailable");button.disabled=true;
     button.innerHTML=value+"<small>"+(past?"LEWAT":beyond?"TUTUP": "MEMUAT")+"</small>";
   }else{
     button.classList.add("available");button.innerHTML=value+"<small>TERSEDIA</small>";
     button.setAttribute("aria-label",value+" tersedia");
     if(selected===value){button.classList.add("selected");button.setAttribute("aria-pressed","true");}else{button.setAttribute("aria-pressed","false");}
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
 if(bookingInProgress)return;
 const name=document.getElementById("customerName").value.trim();
 const phone=document.getElementById("customerPhone").value.trim();
 const date=dateInput.value,time=selectedTime||timeInput.value,duration=Number(durationInput.value);
 const notes=document.getElementById("bookingNotes").value.trim()||null;
 if(!name||!phone||!date||!time){messageBox.textContent="Lengkapi nama, nomor WhatsApp, tanggal, dan pilih jam yang tersedia.";return;}
 const todayKey=dateString(jakartaNow()),maxBookingDate=new Date(jakartaNow());maxBookingDate.setDate(maxBookingDate.getDate()+90);
 if(date<todayKey||date>dateString(maxBookingDate)){messageBox.textContent="Tanggal booking harus hari ini sampai maksimal 90 hari ke depan.";return;}
 if(!Number.isInteger(duration)||duration<1||duration>3){messageBox.textContent="Durasi booking harus 1 sampai 3 jam.";return;}
 if(!/^([01]\d|2[0-2]):00$/.test(time)){messageBox.textContent="Pilih jam mulai yang tersedia antara 07:00 dan 22:00.";return;}
 if(!slotsLoaded||loadingSlots){messageBox.textContent="Jadwal belum siap. Tunggu sampai jadwal selesai dimuat, lalu coba lagi.";return;}
 const digits=phone.replace(/[^0-9]/g,"");
 if(digits.length<9||digits.length>15){messageBox.textContent="Periksa kembali nomor WhatsApp (9–15 digit).";return;}
 const startHour=Number(time.split(":")[0]);
 if(startHour+duration>23||slotIsBooked(startHour,duration)){messageBox.textContent="Jadwal tersebut sudah tidak tersedia. Silakan pilih jam lain.";await loadBookedSlots();return;}
 const rate=startHour>=17?300000:250000,total=rate*duration;
 const submitButton=bookingSubmitButton;
 bookingInProgress=true;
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
   paymentStep.hidden=false;form.hidden=true;document.getElementById("resumeBookingPanel").hidden=true;messageBox.classList.remove("booking-success");
   paymentStep.scrollIntoView({behavior:"smooth",block:"start"});
   await loadBookedSlots();
 }catch(error){
   console.error("V35 booking error:",error);
   const raw=error?.message||"Terjadi kesalahan saat menyimpan booking.";
   messageBox.textContent=raw.includes("Jadwal tersebut sudah terisi")?"Maaf, jadwal tersebut baru saja terisi. Silakan pilih jam lain.":raw;
   messageBox.classList.remove("booking-success");
   await loadBookedSlots();
 }finally{
   bookingInProgress=false;
   submitButton.disabled=false;submitButton.innerHTML='LANJUT KE PEMBAYARAN DP <span>↗</span>';
 }
});

document.getElementById("copyDraftCode").addEventListener("click",async()=>{
 if(!activeDraft)return;
 try{await navigator.clipboard.writeText(activeDraft.bookingCode);document.getElementById("copyDraftCode").textContent="TERSALIN ✓";}
 catch{const t=document.createElement("textarea");t.value=activeDraft.bookingCode;document.body.appendChild(t);t.select();document.execCommand("copy");t.remove();document.getElementById("copyDraftCode").textContent="TERSALIN ✓";}
});

const resumeForm=document.getElementById("resumeBookingForm");
const resumeMessage=document.getElementById("resumeBookingMessage");
resumeForm.addEventListener("submit",async event=>{
 event.preventDefault();
 const code=document.getElementById("resumeBookingCode").value.trim().toUpperCase();
 const phone=document.getElementById("resumeBookingPhone").value.replace(/[^0-9]/g,"");
 const btn=document.getElementById("resumeBookingButton");
 resumeMessage.textContent="";
 if(phone.length<9||phone.length>15){resumeMessage.textContent="Periksa nomor WhatsApp (9–15 digit).";return;}
 btn.disabled=true;btn.textContent="MEMERIKSA BOOKING...";
 try{
  const {data,error}=await supabaseClient.rpc("get_customer_booking",{p_booking_code:code,p_customer_phone:phone});
  if(error)throw error;
  const b=Array.isArray(data)?data[0]:null;
  if(!b){resumeMessage.textContent="Booking tidak ditemukan. Periksa kembali kode dan nomor WhatsApp.";return;}
  if(b.booking_status==="pending"&&b.payment_status==="pending_verification"){
   resumeMessage.textContent="Bukti DP sudah dikirim dan sedang menunggu pemeriksaan admin.";
   const link=document.createElement("a");link.href="riwayat.html?kode="+encodeURIComponent(b.booking_code);link.textContent=" Lihat status booking.";link.className="booking-history-link";resumeMessage.appendChild(link);return;
  }
  if(b.booking_status==="confirmed"||b.payment_status==="dp_paid"||b.payment_status==="paid"){
   resumeMessage.textContent="Booking sudah dikonfirmasi atau pembayaran sudah tercatat.";
   const link=document.createElement("a");link.href="riwayat.html?kode="+encodeURIComponent(b.booking_code);link.textContent=" Lihat struk booking.";link.className="booking-history-link";resumeMessage.appendChild(link);return;
  }
  if(b.booking_status!=="pending"||b.payment_status!=="unpaid"){
   resumeMessage.textContent="Booking ini tidak dapat dilanjutkan ke pembayaran. Periksa status melalui halaman riwayat booking.";return;
  }
  if(!b.expires_at||new Date(b.expires_at).getTime()<=Date.now()){
   resumeMessage.textContent="Waktu penahanan booking sudah berakhir. Silakan pilih jadwal yang masih tersedia dan buat booking baru.";return;
  }
  activeDraft={bookingId:b.booking_id,bookingCode:b.booking_code,phone,dp:Number(b.dp_required),total:Number(b.total_price)};
  document.getElementById("draftBookingCode").textContent=b.booking_code;
  document.getElementById("draftDpAmount").textContent=rupiah(activeDraft.dp);
  document.getElementById("draftTotalAmount").textContent="Total sewa: "+rupiah(activeDraft.total);
  document.getElementById("paymentProofFile").value="";
  document.getElementById("paymentProofMessage").textContent="";
  document.getElementById("resumeBookingPanel").hidden=true;
  paymentStep.hidden=false;form.hidden=true;
  paymentStep.scrollIntoView({behavior:"smooth",block:"start"});
 }catch(error){
  console.error("V35 booking recovery error:",error);
  resumeMessage.textContent="Gagal memeriksa booking. Coba lagi beberapa saat.";
 }finally{
  btn.disabled=false;btn.textContent="CARI & LANJUTKAN ↗";
 }
});
let proofSubmissionInProgress=false;
document.getElementById("paymentProofForm").addEventListener("submit",async event=>{
 event.preventDefault();
 if(proofSubmissionInProgress)return;
 const msg=document.getElementById("paymentProofMessage"),file=document.getElementById("paymentProofFile").files[0],btn=document.getElementById("sendProofButton");
 if(!activeDraft){msg.textContent="Sesi booking tidak ditemukan. Silakan buat booking kembali.";return;}
 if(!file){msg.textContent="Pilih foto bukti pembayaran terlebih dahulu.";return;}
 if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5*1024*1024){msg.textContent="File harus JPG, PNG, atau WEBP maksimal 5 MB.";return;}
 const data=new FormData();data.append("booking_id",activeDraft.bookingId);data.append("phone",activeDraft.phone);data.append("proof",file);
 proofSubmissionInProgress=true;btn.disabled=true;btn.textContent="MENGIRIM BUKTI...";msg.textContent="Mengunggah bukti pembayaran ke sistem...";
 try{
   const response=await fetch(SUPABASE_URL+"/functions/v1/submit-payment-proof",{method:"POST",headers:{apikey:SUPABASE_PUBLISHABLE_KEY},body:data});
   let result={};
   try{result=await response.json();}catch{throw new Error("Server mengirim respons yang tidak dapat dibaca. Coba periksa status booking sebelum mengirim ulang.");}
   if(!response.ok)throw new Error(result.error||"Bukti pembayaran gagal dikirim.");
   const code=activeDraft.bookingCode;
   const complete=document.createElement("div");complete.className="payment-complete";
   const kicker=document.createElement("span");kicker.className="section-kicker";kicker.textContent="STEP 03 / SELESAI DIKIRIM";
   const heading=document.createElement("h3");heading.append("BUKTI ");const emphasis=document.createElement("em");emphasis.textContent="TERKIRIM.";heading.appendChild(emphasis);
   const paragraph=document.createElement("p");paragraph.textContent=result.message||"Bukti pembayaran berhasil dikirim dan menunggu pemeriksaan admin.";
   const summary=document.createElement("div");summary.className="payment-summary";
   const codeWrap=document.createElement("div"),small=document.createElement("small"),strong=document.createElement("strong");small.textContent="KODE BOOKING";strong.textContent=code;codeWrap.append(small,strong);
   const copy=document.createElement("button");copy.type="button";copy.className="copy-code-btn";copy.textContent="SALIN KODE";
   copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(code);copy.textContent="TERSALIN ✓";}catch{copy.textContent=code;}});
   summary.append(codeWrap,copy);
   const receipt=document.createElement("a");receipt.className="btn btn-dark";receipt.href="riwayat.html?kode="+encodeURIComponent(code);receipt.textContent="LIHAT STRUK BOOKING ↗";
   const note=document.createElement("p");note.className="form-note";note.textContent="Admin akan memeriksa bukti pembayaran. Status booking berubah menjadi terkonfirmasi setelah DP disetujui.";
   complete.append(kicker,heading,paragraph,summary,receipt,note);
   paymentStep.replaceChildren(complete);
 }catch(error){console.error("V35 payment proof error:",error);msg.textContent=error.message||"Bukti pembayaran gagal dikirim.";}
 finally{proofSubmissionInProgress=false;if(!paymentStep.querySelector(".payment-complete")){btn.disabled=false;btn.innerHTML='KIRIM BUKTI KE ADMIN <span>↗</span>';}}
});

(async()=>{try{const {data:{session}}=await supabaseClient.auth.getSession();if(!session?.user)return;const {data:profile}=await supabaseClient.from("member_profiles").select("full_name,phone").eq("id",session.user.id).maybeSingle();if(profile){const n=document.getElementById("customerName"),p=document.getElementById("customerPhone");if(n&&!n.value)n.value=profile.full_name||"";if(p&&!p.value)p.value=profile.phone||"";}}catch(error){console.warn("V35 member prefill:",error);}})();
renderSlots();updateEstimate();loadBookedSlots({resetSelection:true});loadCalendar();
