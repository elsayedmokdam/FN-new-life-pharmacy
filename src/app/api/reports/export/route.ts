import { NextRequest, NextResponse } from "next/server";
import { proxyFetch } from "@/lib/proxyFetch";
import { BASE_URL } from "@/services/config";
import { apiLanguage } from "@/services/utils/helpers/apiLanguage";
import { getAccessToken } from "@/services/utils/helpers/getMyToken";

const KEYS = [
  "report",
  "period",
  "from",
  "to",
  "branchId",
  "supplierId",
  "employeeId",
  "categoryId",
  "lang",
];

/** Proxies PDF / Excel exports: injects the server-only Bearer token and streams the file. */
export async function GET(req: NextRequest) {
  const token = await getAccessToken();
  if (!token) return new NextResponse("Unauthorized", { status: 401 });

  const sp = req.nextUrl.searchParams;
  const format = sp.get("format") === "excel" ? "excel" : "pdf";
  const qs = new URLSearchParams();
  for (const k of KEYS) {
    const v = sp.get(k);
    if (v) qs.set(k, v);
  }

  const { res, errorResponse } = await proxyFetch(
    `${BASE_URL}/reports/export/${format}?${qs}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Accept-Language": await apiLanguage(),
      },
    },
    60_000,
  );
  if (errorResponse) return errorResponse;

  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: "Export failed" }));
    return NextResponse.json(
      { message: body.message ?? "Export failed", issues: body.issues },
      { status: res.status },
    );
  }

  return new NextResponse(res.body, {
    headers: {
      "Content-Type":
        res.headers.get("content-type") ?? "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition":
        res.headers.get("content-disposition") ??
        `attachment; filename="newlife-report.${format === "excel" ? "xlsx" : "pdf"}"`,
      "Cache-Control": "no-store",
    },
  });
}
