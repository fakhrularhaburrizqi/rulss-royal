import Link from "next/link";

import { resolveActiveRole } from "@/lib/auth/authorization";
import { roleHome } from "@/lib/auth/roles";

async function resolveHome(): Promise<string> {
  try {
    return roleHome(await resolveActiveRole());
  } catch {
    return "/login";
  }
}

export default async function AksesDitolakPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawDari = params.dari;
  const dari =
    typeof rawDari === "string" && rawDari.startsWith("/dashboard") ? rawDari : null;

  const home = await resolveHome();

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-lg rounded-lg border border-emerald-900/10 bg-white p-8 text-center shadow-sm">
        <p className="font-mono text-sm font-semibold text-emerald-700">403</p>
        <h1 className="mt-2 text-xl font-semibold text-emerald-950">
          Akses Ditolak
        </h1>
        <p className="mt-3 text-sm leading-6 text-emerald-800">
          Halaman ini tidak tersedia untuk peran Anda saat ini.
        </p>
        {dari && (
          <p className="mt-3 break-all font-mono text-xs text-emerald-700">
            {dari}
          </p>
        )}
        <Link
          href={home}
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
        >
          Kembali ke halaman kerja
        </Link>
      </div>
    </div>
  );
}
