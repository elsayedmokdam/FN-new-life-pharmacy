import { NextRequest, NextResponse } from "next/server";
import { proxyFetch } from "@/lib/proxyFetch";
import { BASE_URL } from "@/services/config";
import { isObjectId } from "@/services/utils/helpers/validators";

/**
 * Public image proxy strictly for published active Platform Service banners.
 * Backend validates FileCategoryEnum.PLATFORM_SERVICE_IMAGE + published/active service link.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isObjectId(id)) return new NextResponse("Not found", { status: 404 });

  const { res, errorResponse } = await proxyFetch(
    `${BASE_URL}/platform-services/public/images/${id}`,
  );
  if (errorResponse) return errorResponse;

  if (!res.ok) {
    return new NextResponse("Not found", { status: res.status });
  }

  return new NextResponse(res.body, {
    headers: {
      "Content-Type": res.headers.get("content-type") ?? "image/webp",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
      "Cache-Control": "public, max-age=600",
    },
  });
}
