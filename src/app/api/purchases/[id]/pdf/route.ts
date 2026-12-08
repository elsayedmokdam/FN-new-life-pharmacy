import { NextRequest, NextResponse } from "next/server";
import { proxyFetch } from "@/lib/proxyFetch";
import { BASE_URL } from "@/services/config";
import { apiLanguage } from "@/services/utils/helpers/apiLanguage";
import { getAccessToken } from "@/services/utils/helpers/getMyToken";
import { isObjectId } from "@/services/utils/helpers/validators";

/** Streams bilingual branded Purchase Invoice PDF without exposing session token. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const token = await getAccessToken();
  if (!token) return new NextResponse("Unauthorized", { status: 401 });
  if (!isObjectId(id)) return new NextResponse("Not found", { status: 404 });

  const lang = req.nextUrl.searchParams.get("lang") === "en" ? "en" : "ar";
  const { res, errorResponse } = await proxyFetch(
    `${BASE_URL}/purchases/${id}/pdf?lang=${lang}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Accept-Language": await apiLanguage(),
      },
    },
  );
  if (errorResponse) return errorResponse;

  if (!res.ok) {
    const body = await res
      .json()
      .catch(() => ({ message: "PDF export failed" }));
    return NextResponse.json(
      { message: body.message ?? "PDF export failed" },
      { status: res.status },
    );
  }

  return new NextResponse(res.body, {
    headers: {
      "Content-Type": "application/pdf",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition":
        res.headers.get("content-disposition") ??
        `inline; filename="purchase-${id}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
