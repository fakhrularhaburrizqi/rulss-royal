import { NextRequest, NextResponse } from "next/server";

import { parseReportRange } from "@/lib/dashboard/report-range";
import { buildSalesReportCsv } from "@/lib/dashboard/sales-report-csv";
import { listReportOrders } from "@/lib/dashboard/sales-report";
import { requireOrderContext } from "@/lib/order/context";
import { getOrderErrorMessage, OrderDomainError } from "@/lib/order/errors";
import { requireRole } from "@/lib/auth/authorization";

const ERROR_STATUS: Readonly<Record<string, number>> = {
  UNAUTHENTICATED: 401,
  OUTLET_ACCESS_DENIED: 403,
  OUTLET_NOT_FOUND: 404,
  INVALID_INPUT: 400,
};

export async function GET(request: NextRequest) {
  /*
   * Sales reports are an owner-only operation on top of the reports.view
   * permission check inside requireOrderContext.
   */
  try {
    await requireRole("OWNER");
  } catch (error) {
    const unauthenticated =
      error instanceof Error && error.message === "Unauthorized";
    return NextResponse.json(
      {
        code: unauthenticated ? "UNAUTHENTICATED" : "OUTLET_ACCESS_DENIED",
        message: unauthenticated
          ? getOrderErrorMessage("UNAUTHENTICATED")
          : "Anda tidak memiliki akses untuk mengunduh laporan penjualan.",
      },
      { status: unauthenticated ? 401 : 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const outletId = searchParams.get("outlet") ?? "";
  const params = Object.fromEntries(searchParams.entries());

  let context: Awaited<ReturnType<typeof requireOrderContext>>;
  try {
    context = await requireOrderContext(outletId, "reports.view");
  } catch (error) {
    const code = error instanceof OrderDomainError ? error.code : "INTERNAL_ERROR";
    return NextResponse.json({ code }, { status: ERROR_STATUS[code] ?? 500 });
  }

  const range = parseReportRange(params);

  try {
    const rows = await listReportOrders(context.actor.tenantId, context.outletId, range);
    const csv = buildSalesReportCsv(rows);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="laporan-penjualan-${range.startKey}-${range.endKey}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ code: "INTERNAL_ERROR" }, { status: 500 });
  }
}
