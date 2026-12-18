"use client";

import { useEffect, useState, useTransition } from "react";
import { Calendar, CheckCircle2, Clock } from "lucide-react";
import { createPublicBooking, getPublicSlots } from "./actions";

type Service = { id: string; name: string; description: string | null; duration_minutes: number; price: number | null };
type Slot = { startsAt: string; endsAt: string };
type Receipt = { serviceName: string; date: string; time: string; customerName: string; email: string; phone: string; price: number | null; manageToken?: string; };

function formatTime(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat("id-ID", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
}
function todayInTimezone(timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export default function BookingForm({ businessId, timezone, services }: { businessId: string; timezone: string; services: Service[] }) {
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [date, setDate] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDate(todayInTimezone(timezone)), 0);
    return () => window.clearTimeout(timeout);
  }, [timezone]);
  const [slotsLoaded, setSlotsLoaded] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [loadingSlots, startLoadingSlots] = useTransition();
  const [submitting, startSubmitting] = useTransition();

  const selectedService = services.find((s) => s.id === serviceId);

  function loadSlots() {
    if (!selectedService || !date) return;
    setError(null); setSelectedSlot(null); setSlotsLoaded(false);
    startLoadingSlots(async () => {
      const result = await getPublicSlots({ businessId, serviceId: selectedService.id, date, timezone, durationMinutes: selectedService.duration_minutes });
      setSlots(result); setSlotsLoaded(true);
    });
  }

  function submit() {
    if (!selectedService || !selectedSlot) return;
    setError(null);
    startSubmitting(async () => {
      const result = await createPublicBooking({ businessId, serviceId: selectedService.id, customerName: name, customerEmail: email, customerPhone: phone, startsAt: selectedSlot.startsAt, endsAt: selectedSlot.endsAt });
      if (!result.ok) { setError(result.error || "Gagal membuat booking"); return; }
      setReceipt({
        serviceName: selectedService.name,
        date,
        time: `${formatTime(selectedSlot.startsAt, timezone)} - ${formatTime(selectedSlot.endsAt, timezone)} WIB`,
        customerName: name,
        email,
        phone,
        price: selectedService.price,
        manageToken: result.manageToken,
      });
      setSuccess(`Booking berhasil untuk ${formatTime(selectedSlot.startsAt, timezone)}. Konfirmasi akan dikirim jika email diisi.`);
      setSlots([]); setSelectedSlot(null);
    });
  }

  if (services.length === 0) return <p className="rounded-xl border border-dashed border-[#D8D2C8] bg-[#FAFAF7] p-6 font-display text-base text-[#5C5C57]">Belum ada layanan yang tersedia.</p>;
  function resetForm() {
    setSuccess(null);
    setReceipt(null);
    setError(null);
    setSelectedSlot(null);
    setSlots([]);
    setSlotsLoaded(false);
    setName("");
    setEmail("");
    setPhone("");
  }

  function printReceipt() {
    if (!receipt) return;
    const win = window.open("", "_blank", "width=800,height=600");
    if (!win) { window.print(); return; }
    const rows = [
      ["Nama", receipt.customerName],
      ["Tanggal", receipt.date],
      ["Waktu", receipt.time],
      ...(receipt.price != null ? [["Harga", `Rp ${Number(receipt.price).toLocaleString("id-ID")}`]] : []),
      ...(receipt.email ? [["Email", receipt.email]] : []),
      ...(receipt.phone ? [["WhatsApp", receipt.phone]] : []),
      ["Status", "Tercatat"],
    ];
    const html = `<!doctype html><html><head><meta charset="utf-8"/><title>Bukti Booking</title>
      <style>
        body{font-family:ui-sans-serif,system-ui,sans-serif;margin:0;padding:32px;color:#1A1408;background:#fff}
        .card{max-width:720px;margin:0 auto;border:1px solid #D8C9A0;border-radius:20px;overflow:hidden}
        .head{padding:24px;border-bottom:1px dashed #D8C9A0;background:#FBF6EA}
        .label{font-size:11px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#7A5A24;margin:0 0 8px}
        h1{margin:0;font-size:28px;font-weight:600}
        .rows{padding:20px 24px}
        .row{display:flex;justify-content:space-between;gap:16px;padding:10px 0;border-bottom:1px solid #EFE6CC;font-size:14px}
        .row:last-child{border-bottom:none}
        .k{color:#6B572F}.v{font-weight:600;text-align:right}
        .foot{padding:0 24px 20px;font-size:12px;color:#6B572F}
        @media print{body{padding:0}.card{border:none}}
      </style></head><body>
      <div class="card">
        <div class="head"><p class="label">Bukti Booking</p><h1>${receipt.serviceName}</h1></div>
        <div class="rows">${rows.map(([k,v]) => `<div class="row"><span class="k">${k}</span><span class="v">${String(v).replace(/</g,"&lt;")}</span></div>`).join("")}</div>
        <p class="foot">Simpan bukti ini sebagai referensi kedatangan Anda.</p>
      </div>
      <script>window.onload=()=>{window.print();}</script>
      </body></html>`;
    win.document.open();
    win.document.write(html);
    win.document.close();
  }

  if (success && receipt) return (
    <div className="rounded-2xl border border-[#8A6530]/25 bg-[#FBF6EA] p-8 font-display text-[#1A1408]">
      <div className="flex items-center gap-3 text-[#7A5920]">
        <CheckCircle2 size={24} />
        <p className="text-lg font-bold">Booking berhasil dicatat</p>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-[#5A4A2E]">Simpan bukti booking ini sebagai referensi kedatangan Anda.</p>

      <div id="booking-receipt" className="mt-6 overflow-hidden rounded-2xl border border-[#C5A059]/25 bg-[#F3E7BF]">
        <div className="border-b border-dashed border-[#B9965A]/35 px-5 py-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#7A5A24]">Bukti Booking</p>
          <p className="mt-2 text-2xl font-medium text-[#1A1408]">{receipt.serviceName}</p>
        </div>
        <div className="space-y-3 px-5 py-5 text-sm">
          <div className="flex items-start justify-between gap-4"><span className="text-[#6B572F]">Nama</span><span className="text-right font-semibold text-[#1A1408]">{receipt.customerName}</span></div>
          <div className="flex items-start justify-between gap-4"><span className="text-[#6B572F]">Tanggal</span><span className="text-right font-semibold text-[#1A1408]">{receipt.date}</span></div>
          <div className="flex items-start justify-between gap-4"><span className="text-[#6B572F]">Waktu</span><span className="text-right font-semibold text-[#1A1408]">{receipt.time}</span></div>
          {receipt.price != null ? <div className="flex items-start justify-between gap-4"><span className="text-[#6B572F]">Harga</span><span className="text-right font-semibold text-[#1A1408]">Rp {Number(receipt.price).toLocaleString("id-ID")}</span></div> : null}
          {receipt.email ? <div className="flex items-start justify-between gap-4"><span className="text-[#6B572F]">Email</span><span className="text-right font-semibold text-[#1A1408]">{receipt.email}</span></div> : null}
          {receipt.phone ? <div className="flex items-start justify-between gap-4"><span className="text-[#6B572F]">WhatsApp</span><span className="text-right font-semibold text-[#1A1408]">{receipt.phone}</span></div> : null}
          <div className="flex items-start justify-between gap-4"><span className="text-[#6B572F]">Status</span><span className="rounded-full bg-[#D8B45A]/30 px-3 py-1 text-right text-xs font-bold uppercase tracking-wider text-[#6A4D14]">Tercatat</span></div>
        </div>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-[#6B572F]">{success}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={printReceipt} className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-[#C5A059] to-[#8E6E36] px-5 py-3 text-sm font-bold uppercase tracking-widest text-black transition hover:brightness-105 active:scale-[0.99]">
          Cetak / Simpan PDF
        </button>
        {receipt.manageToken ? (
          <a href={`/booking/${receipt.manageToken}`} className="inline-flex items-center justify-center rounded-xl border border-[#8A6530]/35 bg-[#F3E7BF] px-5 py-3 text-sm font-bold uppercase tracking-widest text-[#5C4012] transition hover:bg-[#EEDCA8]">
            Lihat bukti booking
          </a>
        ) : null}
        <button type="button" onClick={resetForm} className="inline-flex items-center justify-center rounded-xl border border-[#8A6530]/25 px-5 py-3 text-sm font-semibold text-[#5C4012] transition hover:bg-[#F3E7BF]">
          Buat booking lagi
        </button>
      </div>
      {receipt.manageToken ? <p className="mt-3 text-xs text-[#6B572F]">Simpan link “Lihat bukti booking” agar bukti tetap bisa dibuka setelah halaman ditutup/refresh.</p> : null}
    </div>
  );

  const inputClass = "w-full rounded-xl border border-[#8A6530]/35 bg-[#F3E7BF] px-5 py-4 text-sm !text-[#1A1408] placeholder:!text-[#7A6540] caret-[#1A1408] outline-none transition focus:border-[#5C4012] focus:ring-2 focus:ring-[#7A5920]/15 [color-scheme:light]";

  return (
    <div className="space-y-8 font-display">
      <div>
        <label className="mb-3 block text-xs font-bold uppercase tracking-widest text-[#5A4216]">Pilih Layanan</label>
        <select value={serviceId} onChange={(e) => { setServiceId(e.target.value); setSlots([]); setSelectedSlot(null); setSlotsLoaded(false); }} className={inputClass}>
          {services.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.duration_minutes} Menit{s.price != null ? ` · Rp ${Number(s.price).toLocaleString("id-ID")}` : ""}</option>)}
        </select>
        {selectedService?.description ? <p className="mt-2 text-xs italic text-[#5A4216]">{selectedService.description}</p> : null}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <label className="block">
          <span className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#5A4216]"><Calendar size={14} className="text-[#C5A059]" />Tanggal</span>
          <input type="date" value={date} onChange={(e) => { setDate(e.target.value); setSlots([]); setSelectedSlot(null); setSlotsLoaded(false); }} className={inputClass} />
        </label>
        <div className="flex items-end">
          <button type="button" onClick={loadSlots} disabled={loadingSlots || !date} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#C5A059] to-[#8E6E36] px-6 py-4 text-sm font-bold uppercase tracking-widest text-black transition hover:brightness-105 active:scale-[0.99] disabled:opacity-50">
            <Clock size={16} />
            {loadingSlots ? "Memuat..." : "Lihat Slot Tersedia"}
          </button>
        </div>
      </div>

      {slotsLoaded ? (
        slots.length > 0 ? (
          <div>
            <p className="mb-3 text-xs font-bold uppercase tracking-widest text-[#5A4216]">Jam Tersedia</p>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {slots.map((slot) => {
                const label = formatTime(slot.startsAt, timezone);
                const active = selectedSlot?.startsAt === slot.startsAt;
                return (
                  <button key={slot.startsAt} type="button" onClick={() => setSelectedSlot(slot)} className={`rounded-xl border px-3 py-3 text-sm font-semibold transition ${active ? "border-[#7A5920] bg-[#7A5920] text-[#FBF6EA]" : "border-[#B9965A]/35 bg-[#FBF6EA] text-[#3D2E12] hover:border-[#7A5920]/50 hover:bg-[#F3E8C8]"}`}>
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        ) : <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">Tidak ada slot tersedia untuk tanggal ini. Coba tanggal lain atau pastikan jam buka sudah diatur.</p>
      ) : null}

      {selectedSlot ? (
        <div className="space-y-5 rounded-2xl border border-[#B9965A]/30 bg-[#EEDCA8] p-6">
          <div className="rounded-xl bg-[#FBF6EA] px-4 py-3 text-sm font-semibold text-[#3D2E12] shadow-sm">
            Jadwal dipilih: <span className="text-[#8E6E36]">{formatTime(selectedSlot.startsAt, timezone)} - {formatTime(selectedSlot.endsAt, timezone)}</span>
          </div>
          <label className="block"><span className="mb-2 block text-xs font-bold uppercase tracking-widest text-[#5A4216]">Nama</span><input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="Nama lengkap" required spellCheck={false} /></label>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block"><span className="mb-2 block text-xs font-bold uppercase tracking-widest text-[#5A4216]">Email</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} placeholder="email@contoh.com" /></label>
            <label className="block"><span className="mb-2 block text-xs font-bold uppercase tracking-widest text-[#5A4216]">Nomor WhatsApp</span><input type="tel" inputMode="numeric" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^0-9+]/g, ""))} className={inputClass} placeholder="08xxxxxxxxxx" spellCheck={false} /></label>
          </div>
          {error ? <p className="rounded-xl bg-red-100/80 px-4 py-3 text-sm text-red-700">{error}</p> : null}
          <button type="button" onClick={submit} disabled={submitting || !name || (!email && !phone)} className="w-full rounded-xl bg-gradient-to-r from-[#C5A059] to-[#8E6E36] px-4 py-4 text-sm font-bold uppercase tracking-widest text-black transition hover:brightness-105 active:scale-[0.99] disabled:opacity-50">
            {submitting ? "Menyimpan..." : "Konfirmasi Booking"}
          </button>
          <p className="text-center text-[11px] uppercase tracking-widest text-[#5A4216]">Isi email atau nomor WhatsApp agar konfirmasi bisa dikirim.</p>
        </div>
      ) : null}
    </div>
  );
}
