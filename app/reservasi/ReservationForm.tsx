"use client";

import React, { useCallback, useMemo, useState } from "react";

type ReservationFormProps = {
  outletId: string;
  outletName: string;
};

type CreatedReservation = {
  bookingCode: string;
  customerName: string;
  customerPhone: string;
  partySize: number;
  reservationTime: string;
  notes: string | null;
  status: string;
};

type FieldErrors = Partial<Record<"customerName" | "customerPhone" | "partySize" | "reservationTime", string>>;

const INPUT_CLASS =
  "w-full rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm text-white placeholder-zinc-500 transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/40 focus:outline-none";

const LABEL_CLASS = "block text-sm font-medium text-zinc-300";

function toLocalDateTimeValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function validateForm(form: {
  customerName: string;
  customerPhone: string;
  partySize: string;
  reservationTime: string;
}): FieldErrors {
  const errors: FieldErrors = {};

  const name = form.customerName.trim();
  if (name.length < 2) {
    errors.customerName = "Nama minimal 2 karakter.";
  } else if (name.length > 80) {
    errors.customerName = "Nama maksimal 80 karakter.";
  }

  const phone = form.customerPhone.replace(/[\s-]/g, "");
  if (!/^\+?\d{9,15}$/.test(phone)) {
    errors.customerPhone = "Nomor WhatsApp harus 9 sampai 15 digit.";
  }

  const partySize = Number(form.partySize);
  if (!Number.isInteger(partySize) || partySize < 1) {
    errors.partySize = "Jumlah tamu minimal 1.";
  } else if (partySize > 50) {
    errors.partySize = "Jumlah tamu maksimal 50.";
  }

  if (!form.reservationTime) {
    errors.reservationTime = "Tanggal dan jam kedatangan wajib diisi.";
  } else if (new Date(form.reservationTime).getTime() <= Date.now()) {
    errors.reservationTime = "Waktu reservasi sudah lewat. Pilih waktu di masa depan.";
  }

  return errors;
}

function formatReservationTime(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function ReservationForm({ outletId, outletName }: ReservationFormProps) {
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [partySize, setPartySize] = useState("2");
  const [reservationTime, setReservationTime] = useState("");
  const [notes, setNotes] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<CreatedReservation | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const minDateTime = useMemo(() => toLocalDateTimeValue(new Date()), []);

  const detailText = useCallback(() => {
    if (!created) return "";
    const lines = [
      `Kode Booking: ${created.bookingCode}`,
      `Outlet: ${outletName}`,
      `Nama: ${created.customerName}`,
      `Waktu: ${formatReservationTime(created.reservationTime)}`,
      `Jumlah tamu: ${created.partySize} pax`,
    ];
    if (created.notes) {
      lines.push(`Catatan: ${created.notes}`);
    }
    return lines.join("\n");
  }, [created, outletName]);

  const copyText = useCallback(async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setCopiedKey(null);
    }
  }, []);

  const handleSubmit = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setSubmitError(null);

      const errors = validateForm({ customerName, customerPhone, partySize, reservationTime });
      setFieldErrors(errors);
      if (Object.keys(errors).length > 0) {
        return;
      }

      setSubmitting(true);
      try {
        const response = await fetch("/api/v1/reservations", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            outletId,
            customerName: customerName.trim(),
            customerPhone: customerPhone.trim(),
            partySize: Number(partySize),
            reservationTime: new Date(reservationTime).toISOString(),
            notes: notes.trim() === "" ? undefined : notes.trim(),
          }),
        });

        const payload = await response.json().catch(() => null);
        if (!response.ok || !payload || typeof payload.bookingCode !== "string") {
          const message =
            (payload as { message?: string } | null)?.message ??
            "Reservasi gagal dibuat. Silakan coba lagi.";
          setSubmitError(message);
          return;
        }

        setCreated(payload as CreatedReservation);
        setFieldErrors({});
      } catch {
        setSubmitError("Tidak dapat terhubung ke server. Periksa koneksi Anda lalu coba lagi.");
      } finally {
        setSubmitting(false);
      }
    },
    [customerName, customerPhone, notes, outletId, partySize, reservationTime]
  );

  const resetForm = useCallback(() => {
    setCreated(null);
    setCustomerName("");
    setCustomerPhone("");
    setPartySize("2");
    setReservationTime("");
    setNotes("");
    setFieldErrors({});
    setSubmitError(null);
    setCopiedKey(null);
  }, []);

  if (created) {
    return (
      <section
        aria-live="polite"
        className="rounded-xl border border-zinc-800 bg-zinc-900 p-5 sm:p-6"
      >
        <div className="flex items-center gap-3">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
              <path
                fillRule="evenodd"
                d="M16.7 5.3a1 1 0 0 1 0 1.4l-7.5 7.5a1 1 0 0 1-1.4 0L3.3 9.7a1 1 0 1 1 1.4-1.4l3.8 3.8 6.8-6.8a1 1 0 0 1 1.4 0Z"
                clipRule="evenodd"
              />
            </svg>
          </span>
          <div>
            <h2 className="text-lg font-bold text-white">Reservasi Diterima</h2>
            <p className="text-sm text-zinc-400">Simpan kode booking untuk check-in di outlet.</p>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-emerald-800/50 bg-emerald-950/40 p-4 text-center">
          <p className="text-xs font-medium uppercase tracking-widest text-emerald-400">
            Kode Booking
          </p>
          <p className="mt-2 font-mono text-3xl font-bold tracking-widest text-white">
            {created.bookingCode}
          </p>
        </div>

        <dl className="mt-5 space-y-3 text-sm">
          <div className="flex items-start justify-between gap-4 border-b border-zinc-800 pb-3">
            <dt className="text-zinc-400">Waktu Kedatangan</dt>
            <dd className="text-right font-medium text-white">
              {formatReservationTime(created.reservationTime)}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4 border-b border-zinc-800 pb-3">
            <dt className="text-zinc-400">Nama</dt>
            <dd className="text-right font-medium text-white">{created.customerName}</dd>
          </div>
          <div className="flex items-start justify-between gap-4 border-b border-zinc-800 pb-3">
            <dt className="text-zinc-400">Jumlah Tamu</dt>
            <dd className="text-right font-medium text-white">{created.partySize} pax</dd>
          </div>
          <div className="flex items-start justify-between gap-4">
            <dt className="text-zinc-400">Outlet</dt>
            <dd className="text-right font-medium text-white">{outletName}</dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => copyText("code", created.bookingCode)}
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400 focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:outline-none"
          >
            {copiedKey === "code" ? "Kode Tersalin" : "Salin Kode Booking"}
          </button>
          <button
            type="button"
            onClick={() => copyText("detail", detailText())}
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-zinc-700 px-4 py-3 text-sm font-semibold text-zinc-200 transition-colors hover:bg-zinc-800 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none"
          >
            {copiedKey === "detail" ? "Detail Tersalin" : "Salin Detail Reservasi"}
          </button>
        </div>

        <button
          type="button"
          onClick={resetForm}
          className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-xl px-4 py-3 text-sm font-medium text-zinc-400 transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none"
        >
          Buat Reservasi Lain
        </button>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-5 sm:p-6">
      <p className="text-sm leading-relaxed text-zinc-400">
        Isi data di bawah untuk memesan meja. Tim outlet akan mengonfirmasi reservasi Anda lewat
        WhatsApp.
      </p>

      {submitError ? (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-800/60 bg-red-950/40 px-4 py-3 text-sm text-red-300"
        >
          {submitError}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
        <div>
          <label htmlFor="reservation-name" className={LABEL_CLASS}>
            Nama Lengkap
          </label>
          <input
            id="reservation-name"
            name="customerName"
            type="text"
            autoComplete="name"
            required
            value={customerName}
            onChange={(event) => setCustomerName(event.target.value)}
            aria-invalid={fieldErrors.customerName ? true : undefined}
            aria-describedby={fieldErrors.customerName ? "reservation-name-error" : undefined}
            placeholder="Contoh: Budi Santoso"
            className={`mt-1.5 ${INPUT_CLASS}`}
          />
          {fieldErrors.customerName ? (
            <p id="reservation-name-error" className="mt-1.5 text-xs text-red-400">
              {fieldErrors.customerName}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="reservation-phone" className={LABEL_CLASS}>
            Nomor WhatsApp
          </label>
          <input
            id="reservation-phone"
            name="customerPhone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            value={customerPhone}
            onChange={(event) => setCustomerPhone(event.target.value)}
            aria-invalid={fieldErrors.customerPhone ? true : undefined}
            aria-describedby={fieldErrors.customerPhone ? "reservation-phone-error" : undefined}
            placeholder="081234567890"
            className={`mt-1.5 ${INPUT_CLASS}`}
          />
          {fieldErrors.customerPhone ? (
            <p id="reservation-phone-error" className="mt-1.5 text-xs text-red-400">
              {fieldErrors.customerPhone}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="reservation-party-size" className={LABEL_CLASS}>
            Jumlah Tamu (pax)
          </label>
          <input
            id="reservation-party-size"
            name="partySize"
            type="number"
            inputMode="numeric"
            min={1}
            max={50}
            required
            value={partySize}
            onChange={(event) => setPartySize(event.target.value)}
            aria-invalid={fieldErrors.partySize ? true : undefined}
            aria-describedby={fieldErrors.partySize ? "reservation-party-error" : undefined}
            className={`mt-1.5 ${INPUT_CLASS}`}
          />
          {fieldErrors.partySize ? (
            <p id="reservation-party-error" className="mt-1.5 text-xs text-red-400">
              {fieldErrors.partySize}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="reservation-time" className={LABEL_CLASS}>
            Tanggal &amp; Jam Kedatangan
          </label>
          <input
            id="reservation-time"
            name="reservationTime"
            type="datetime-local"
            required
            min={minDateTime}
            value={reservationTime}
            onChange={(event) => setReservationTime(event.target.value)}
            aria-invalid={fieldErrors.reservationTime ? true : undefined}
            aria-describedby={fieldErrors.reservationTime ? "reservation-time-error" : undefined}
            className={`mt-1.5 ${INPUT_CLASS}`}
          />
          {fieldErrors.reservationTime ? (
            <p id="reservation-time-error" className="mt-1.5 text-xs text-red-400">
              {fieldErrors.reservationTime}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="reservation-notes" className={LABEL_CLASS}>
            Catatan Khusus <span className="text-zinc-500">(opsional)</span>
          </label>
          <textarea
            id="reservation-notes"
            name="notes"
            rows={3}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Alergi makanan, kursi bayi, atau permintaan lain"
            className={`mt-1.5 ${INPUT_CLASS} resize-y`}
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400 focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Mengirim Reservasi..." : "Buat Reservasi"}
        </button>
      </form>
    </section>
  );
}
