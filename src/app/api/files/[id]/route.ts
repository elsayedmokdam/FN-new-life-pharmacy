import { NextRequest, NextResponse } from "next/server";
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

  const res = await fetch(`${BASE_URL}/files/${id}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Accept-Language": await apiLanguage(),
    },
    cache: "no-store",
  });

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

  return new NextResponse(res.body, {
    headers: {
      "Content-Type":
        res.headers.get("content-type") ?? "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": res.headers.get("content-disposition") ?? "inline",
      "Cache-Control": "private, max-age=300",
    },
  });
}
