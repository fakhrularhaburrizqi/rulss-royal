import React from "react";
import Link from "next/link";

import { getPublicOutletInfo } from "@/lib/services/reservation.service";
import { ReservationForm } from "./ReservationForm";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function MessageCard({ title, body }: { title: string; body: string }) {
  return (
    <div className="min-h-screen bg-zinc-950 px-4 py-10 text-white">
      <div className="mx-auto max-w-lg">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <h1 className="font-mono text-xl font-bold text-white">{title}</h1>
          <p className="mt-3 text-sm leading-relaxed text-zinc-400">{body}</p>
          <Link
            href="/"
            className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl border border-zinc-700 px-5 py-2.5 text-sm font-semibold text-zinc-200 transition-colors hover:bg-zinc-800 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    </div>
  );
}

export default async function ReservationPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const rawOutlet = params.outlet;
  const outletRef =
    typeof rawOutlet === "string" && rawOutlet.trim() !== "" ? rawOutlet.trim() : undefined;

  let outlet: Awaited<ReturnType<typeof getPublicOutletInfo>> = null;
  try {
    outlet = await getPublicOutletInfo(outletRef);
  } catch {
    outlet = null;
  }

  if (!outlet) {
    return (
      <MessageCard
        title={outletRef ? "Outlet Tidak Ditemukan" : "Outlet Belum Tersedia"}
        body={
          outletRef
            ? "Outlet yang Anda tuju tidak tersedia. Periksa kembali tautan reservasi Anda."
            : "Belum ada outlet aktif untuk reservasi. Silakan coba lagi nanti."
        }
      />
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 px-4 py-8 text-white sm:px-6 sm:py-12">
      <div className="mx-auto max-w-lg">
        <header className="mb-6 flex items-center justify-between gap-3">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-emerald-500">
              Reservasi Meja
            </p>
            <h1 className="mt-1 text-xl font-bold text-white sm:text-2xl">{outlet.name}</h1>
          </div>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-zinc-400 transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none"
          >
            Beranda
          </Link>
        </header>

        <ReservationForm outletId={outlet.id} outletName={outlet.name} />
      </div>
    </div>
  );
}
