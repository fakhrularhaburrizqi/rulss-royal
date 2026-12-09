"use client";

import React, { useCallback, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { updateReservationAction } from "./reservation-actions";
import { useReservationsQuery } from "./useReservationsQuery";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { DiningTableSummary } from "@/lib/services/dining-table.service";
import type {
  ReservationListResult,
  ReservationSummary,
} from "@/lib/services/reservation.service";
import type {
  ReservationAuthScope,
  ReservationListParams,
} from "@/lib/dashboard/reservation-query-keys";
import { reservationKeys } from "@/lib/dashboard/reservation-query-keys";
import type { ReservationAction } from "@/lib/reservation/status";
import { buildWhatsAppLink } from "@/lib/utils/whatsapp";
import { CalendarDays, MessageCircle, RefreshCw } from "lucide-react";

type ReservationListProps = {
  authScope: ReservationAuthScope;
  outletId: string;
  outletName: string;
  tables: DiningTableSummary[];
  initialData?: ReservationListResult;
  initialDataUpdatedAt?: number;
};

type StatusFilterValue = "ALL" | "PENDING" | "CONFIRMED" | "SEATED" | "CLOSED";

const STATUS_FILTER_OPTIONS: ReadonlyArray<{ value: StatusFilterValue; label: string }> = [
  { value: "ALL", label: "Semua" },
  { value: "PENDING", label: "Menunggu" },
  { value: "CONFIRMED", label: "Dikonfirmasi" },
  { value: "SEATED", label: "Check-in / Seated" },
  { value: "CLOSED", label: "Selesai / Batal" },
];

const STATUS_META: Readonly<
  Record<ReservationSummary["status"], { label: string; className: string }>
> = {
  PENDING: {
    label: "Menunggu",
    className: "border-amber-500/40 bg-amber-500/10 text-amber-400",
  },
  CONFIRMED: {
    label: "Dikonfirmasi",
    className: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
  },
  SEATED: {
    label: "Check-in",
    className: "border-emerald-500 bg-emerald-600 text-white",
  },
  COMPLETED: {
    label: "Selesai",
    className: "border-zinc-600 bg-zinc-800 text-zinc-300",
  },
  CANCELLED: {
    label: "Batal",
    className: "border-red-800/70 bg-red-950/60 text-red-400",
  },
};

const SELECT_CLASS =
  "min-h-11 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/40 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60";

const BUTTON_PRIMARY =
  "inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50";

const BUTTON_DANGER =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-red-900/70 bg-red-950/40 px-3 py-2 text-xs font-semibold text-red-400 transition-colors hover:bg-red-950 focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50";

function parseDateKeyLocal(dateKey: string): Date {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDayLabel(dateKey: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(parseDateKeyLocal(dateKey));
}

function formatTimeLabel(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function formatDateShortLabel(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

function toLocalDateKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function StatusBadge({ status }: { status: ReservationSummary["status"] }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

type RowActionsProps = {
  reservation: ReservationSummary;
  tables: DiningTableSummary[];
  choice: string;
  busy: boolean;
  error?: string;
  onChoiceChange: (reservationId: string, tableId: string) => void;
  onAction: (reservation: ReservationSummary, action: ReservationAction) => void;
};

function RowActions({
  reservation,
  tables,
  choice,
  busy,
  error,
  onChoiceChange,
  onAction,
}: RowActionsProps) {
  const terminal =
    reservation.status === "COMPLETED" || reservation.status === "CANCELLED";

  const eligibleTables = useMemo(
    () => tables.filter((table) => table.isActive && table.capacity >= reservation.partySize),
    [tables, reservation.partySize]
  );

  const currentTable = reservation.tableId
    ? tables.find((table) => table.id === reservation.tableId)
    : undefined;
  const options =
    currentTable && !eligibleTables.some((table) => table.id === currentTable.id)
      ? [currentTable, ...eligibleTables]
      : eligibleTables;

  if (terminal) {
    return (
      <span className="text-sm text-zinc-500">
        {reservation.tableCode ? `Meja ${reservation.tableCode}` : "Tanpa meja"}
      </span>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <select
        aria-label={`Pilih meja untuk reservasi ${reservation.bookingCode}`}
        value={choice}
        disabled={busy || reservation.status === "SEATED"}
        onChange={(event) => onChoiceChange(reservation.id, event.target.value)}
        className={SELECT_CLASS}
      >
        <option value="">Pilih meja...</option>
        {options.map((table) => (
          <option key={table.id} value={table.id}>
            Meja {table.code} (kap. {table.capacity})
          </option>
        ))}
      </select>
      {options.length === 0 ? (
        <p className="text-xs text-amber-400">Tidak ada meja berkapasitas cukup.</p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {reservation.status === "PENDING" ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onAction(reservation, "confirm")}
            className={BUTTON_PRIMARY}
          >
            Konfirmasi
          </button>
        ) : null}
        {reservation.status === "CONFIRMED" ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onAction(reservation, "checkin")}
            className={BUTTON_PRIMARY}
          >
            Check-in
          </button>
        ) : null}
        {reservation.status === "SEATED" ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onAction(reservation, "complete")}
            className={BUTTON_PRIMARY}
          >
            Selesai
          </button>
        ) : null}
        {reservation.status !== "SEATED" ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onAction(reservation, "cancel")}
            className={BUTTON_DANGER}
          >
            Batalkan
          </button>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="text-xs text-red-400">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function CustomerCell({ reservation, outletName }: { reservation: ReservationSummary; outletName: string }) {
  const message = `Halo ${reservation.customerName}, reservasi ${reservation.bookingCode} pada ${formatDateShortLabel(reservation.reservationTime)} pukul ${formatTimeLabel(reservation.reservationTime)} tercatat atas nama Anda. Ada yang bisa kami bantu?`;
  return (
    <div>
      <div className="font-medium text-white">{reservation.customerName}</div>
      <a
        href={buildWhatsAppLink(reservation.customerPhone, `${message} Terima kasih, ${outletName}.`)}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-0.5 inline-flex items-center gap-1 text-xs text-emerald-400 transition-colors hover:text-emerald-300 hover:underline focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none"
      >
        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
        {reservation.customerPhone}
      </a>
    </div>
  );
}

function TimeCell({ reservation }: { reservation: ReservationSummary }) {
  return (
    <div>
      <div className="font-mono font-semibold text-white">
        {formatTimeLabel(reservation.reservationTime)}
      </div>
      <div className="text-xs text-zinc-500">{formatDateShortLabel(reservation.reservationTime)}</div>
    </div>
  );
}

function BookingCodeCell({ reservation }: { reservation: ReservationSummary }) {
  return (
    <div>
      <div className="font-mono text-sm font-bold text-emerald-400">{reservation.bookingCode}</div>
      {reservation.notes ? (
        <div className="mt-0.5 max-w-[14rem] truncate text-xs text-zinc-500" title={reservation.notes}>
          {reservation.notes}
        </div>
      ) : null}
    </div>
  );
}

export function ReservationList({
  authScope,
  outletId,
  outletName,
  tables,
  initialData,
  initialDataUpdatedAt,
}: ReservationListProps) {
  const queryClient = useQueryClient();
  const [date, setDate] = useState<string>(initialData?.dateKey ?? toLocalDateKey(new Date()));
  const [status, setStatus] = useState<StatusFilterValue>("ALL");
  const [tableChoice, setTableChoice] = useState<Record<string, string>>({});
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const params: ReservationListParams = { date, status };
  const { data, isLoading, isError, error, refetch, isFetching } = useReservationsQuery({
    authScope,
    outletId,
    params,
    initialData,
    initialDataUpdatedAt,
  });

  const reservations = data?.data ?? [];
  const summary = data?.summary;

  const handleChoiceChange = useCallback((reservationId: string, tableId: string) => {
    setTableChoice((prev) => ({ ...prev, [reservationId]: tableId }));
    setRowErrors((prev) => {
      if (!prev[reservationId]) return prev;
      const next = { ...prev };
      delete next[reservationId];
      return next;
    });
  }, []);

  const handleAction = useCallback(
    async (reservation: ReservationSummary, action: ReservationAction) => {
      const chosen = tableChoice[reservation.id] ?? reservation.tableId ?? "";
      if ((action === "confirm" || action === "checkin") && chosen === "") {
        setRowErrors((prev) => ({
          ...prev,
          [reservation.id]: "Pilih meja terlebih dahulu untuk reservasi ini.",
        }));
        return;
      }

      setRowErrors((prev) => {
        const next = { ...prev };
        delete next[reservation.id];
        return next;
      });
      setBusyId(reservation.id);

      try {
        const result = await updateReservationAction({
          outletId,
          reservationId: reservation.id,
          action,
          ...(chosen !== "" ? { tableId: chosen } : {}),
        });
        if (!result.ok) {
          setRowErrors((prev) => ({ ...prev, [reservation.id]: result.message }));
          return;
        }
        await queryClient.invalidateQueries({ queryKey: reservationKeys().lists() });
      } catch {
        setRowErrors((prev) => ({
          ...prev,
          [reservation.id]: "Gagal memperbarui reservasi. Silakan coba lagi.",
        }));
      } finally {
        setBusyId(null);
      }
    },
    [outletId, queryClient, tableChoice]
  );

  const metrics = useMemo(
    () => [
      { label: "Reservasi Hari Ini", value: summary ? String(summary.total) : "0", accent: "text-white" },
      {
        label: "Menunggu Konfirmasi",
        value: summary ? String(summary.pending) : "0",
        accent: "text-amber-400",
      },
      {
        label: "Terkonfirmasi",
        value: summary ? String(summary.confirmed) : "0",
        accent: "text-emerald-400",
      },
      { label: "Total Tamu", value: summary ? `${summary.totalPax} pax` : "0 pax", accent: "text-white" },
    ],
    [summary]
  );

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 bg-zinc-950">
      <div className="mb-6 rounded-xl border border-emerald-800/40 bg-emerald-950/60 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-mono text-2xl font-bold text-white">Manajemen Reservasi</h1>
            <p className="mt-1 text-sm text-emerald-200/80">
              {outletName} · {formatDayLabel(date)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-emerald-800/60 bg-emerald-950/40 px-4 py-2 text-sm font-semibold text-emerald-200 transition-colors hover:bg-emerald-900/50 focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            {isFetching ? "Memuat..." : "Segarkan"}
          </button>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => (
          <div key={metric.label} className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
            <p className="text-sm text-zinc-400">{metric.label}</p>
            <p className={`mt-2 font-mono text-2xl font-bold ${metric.accent}`}>{metric.value}</p>
          </div>
        ))}
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div>
          <label
            htmlFor="reservation-filter-date"
            className="block text-sm font-medium text-zinc-300"
          >
            Tanggal
          </label>
          <input
            id="reservation-filter-date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className={`mt-1.5 ${SELECT_CLASS} sm:w-56`}
          />
        </div>
        <div>
          <label
            htmlFor="reservation-filter-status"
            className="block text-sm font-medium text-zinc-300"
          >
            Status
          </label>
          <select
            id="reservation-filter-status"
            value={status}
            onChange={(event) => setStatus(event.target.value as StatusFilterValue)}
            className={`mt-1.5 ${SELECT_CLASS} sm:w-56`}
          >
            {STATUS_FILTER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-12 text-center text-zinc-400">
          Memuat data reservasi...
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-900/50 bg-red-950/30 p-6 text-center text-red-400"
        >
          {(error as Error)?.message ?? "Gagal memuat data reservasi."}
          <div className="mt-3">
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex min-h-11 items-center rounded-lg border border-red-700 px-4 py-2 text-sm font-semibold text-red-300 transition-colors hover:bg-red-950/60 focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:outline-none"
            >
              Coba Lagi
            </button>
          </div>
        </div>
      ) : reservations.length === 0 ? (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-12 text-center">
          <CalendarDays className="mx-auto mb-3 h-12 w-12 text-zinc-600" aria-hidden="true" />
          <p className="text-lg font-semibold text-zinc-300">Belum ada reservasi</p>
          <p className="mt-1 text-sm text-zinc-500">
            Tidak ada reservasi pada {formatDayLabel(date)} untuk filter ini.
          </p>
        </div>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/80 md:block">
            <Table>
              <TableHeader>
                <TableRow className="border-zinc-800 hover:bg-transparent">
                  <TableHead className="text-zinc-400">Kode Booking</TableHead>
                  <TableHead className="text-zinc-400">Waktu</TableHead>
                  <TableHead className="text-zinc-400">Pelanggan</TableHead>
                  <TableHead className="text-zinc-400">Tamu</TableHead>
                  <TableHead className="text-zinc-400">Meja</TableHead>
                  <TableHead className="text-zinc-400">Status</TableHead>
                  <TableHead className="text-zinc-400">Alokasi &amp; Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reservations.map((reservation) => (
                  <TableRow key={reservation.id} className="border-zinc-800">
                    <TableCell>
                      <BookingCodeCell reservation={reservation} />
                    </TableCell>
                    <TableCell>
                      <TimeCell reservation={reservation} />
                    </TableCell>
                    <TableCell>
                      <CustomerCell reservation={reservation} outletName={outletName} />
                    </TableCell>
                    <TableCell className="font-mono text-white">{reservation.partySize}</TableCell>
                    <TableCell className="text-zinc-300">
                      {reservation.tableCode ? (
                        <span className="font-mono text-emerald-400">{reservation.tableCode}</span>
                      ) : (
                        <span className="text-zinc-500">Belum dialokasi</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={reservation.status} />
                    </TableCell>
                    <TableCell className="min-w-[15rem]">
                      <RowActions
                        reservation={reservation}
                        tables={tables}
                        choice={tableChoice[reservation.id] ?? reservation.tableId ?? ""}
                        busy={busyId === reservation.id}
                        error={rowErrors[reservation.id]}
                        onChoiceChange={handleChoiceChange}
                        onAction={handleAction}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <ul className="space-y-3 md:hidden">
            {reservations.map((reservation) => (
              <li
                key={reservation.id}
                className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <BookingCodeCell reservation={reservation} />
                  <StatusBadge status={reservation.status} />
                </div>
                <div className="mt-3 flex items-start justify-between gap-3">
                  <TimeCell reservation={reservation} />
                  <div className="text-right">
                    <div className="font-mono text-sm font-semibold text-white">
                      {reservation.partySize} pax
                    </div>
                    <div className="text-xs text-zinc-500">
                      {reservation.tableCode ? `Meja ${reservation.tableCode}` : "Belum dialokasi"}
                    </div>
                  </div>
                </div>
                <div className="mt-3 border-t border-zinc-800 pt-3">
                  <CustomerCell reservation={reservation} outletName={outletName} />
                </div>
                <div className="mt-3 border-t border-zinc-800 pt-3">
                  <RowActions
                    reservation={reservation}
                    tables={tables}
                    choice={tableChoice[reservation.id] ?? reservation.tableId ?? ""}
                    busy={busyId === reservation.id}
                    error={rowErrors[reservation.id]}
                    onChoiceChange={handleChoiceChange}
                    onAction={handleAction}
                  />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
