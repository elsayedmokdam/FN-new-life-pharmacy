import { NextRequest, NextResponse } from "next/server";
import { proxyFetch } from "@/lib/proxyFetch";
import { BASE_URL } from "@/services/config";
import { apiLanguage } from "@/services/utils/helpers/apiLanguage";
import { getAccessToken } from "@/services/utils/helpers/getMyToken";
import { isObjectId } from "@/services/utils/helpers/validators";

/** Streams private files (purchase invoices, expense receipts, subscription vouchers) without exposing the session token. */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const token = await getAccessToken();
  if (!token) return new NextResponse("Unauthorized", { status: 401 });
  if (!isObjectId(id)) return new NextResponse("Not found", { status: 404 });

  const { res, errorResponse } = await proxyFetch(`${BASE_URL}/files/${id}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Accept-Language": await apiLanguage(),
    },
  });
  if (errorResponse) return errorResponse;

  if (!res.ok) {
    return new NextResponse(
      res.status === 401
        ? "Unauthorized"
        : res.status === 403
          ? "Forbidden"
          : "Not found",
      { status: res.status },
    );
  }

  const contentType =
    res.headers.get("content-type") ?? "application/octet-stream";
  return new NextResponse(res.body, {
    headers: {
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff",
      ...(contentType === "application/pdf"
        ? { "Content-Security-Policy": "sandbox" }
        : {}),
      "Content-Disposition": res.headers.get("content-disposition") ?? "inline",
      "Cache-Control": res.headers.get("cache-control") ?? "private, max-age=300",
    },
  });
}
