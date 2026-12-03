import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";
import { roleHome } from "@/lib/roleHome";

const PUBLIC_ROUTES = ["/signin", "/login", "/forgot-password"];

const matches = (pathname: string, route: string) =>
  pathname === route || pathname.startsWith(`${route}/`);

export async function proxy(req: NextRequest) {
  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET,
  });

  const { pathname, search } = req.nextUrl;

  // Legacy /login route compatibility -> /signin
  if (pathname === "/login") {
    return NextResponse.redirect(new URL(`/signin${search}`, req.url));
  }

  const expired = !!token?.sessionExpires && Date.now() > token.sessionExpires;
  const isAuth = !!token && !token.error && !expired;
  const role = token?.role;

  // Public auth pages
  if (PUBLIC_ROUTES.some((route) => matches(pathname, route))) {
    if (pathname === "/signin" && isAuth) {
      return NextResponse.redirect(new URL(roleHome(role), req.url));
    }
    return NextResponse.next();
  }

  // Protect private routes
  if (!isAuth) {
    const url = new URL("/signin", req.url);
    url.searchParams.set("callbackUrl", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }

  // Root redirects to role home
  if (pathname === "/") {
    return NextResponse.redirect(new URL(roleHome(role), req.url));
  }

  // Role-portal isolation
  if (matches(pathname, "/admin") && role !== "super_admin") {
    return NextResponse.redirect(new URL(roleHome(role), req.url));
  }
  if (matches(pathname, "/owner") && role !== "owner") {
    return NextResponse.redirect(new URL(roleHome(role), req.url));
  }
  if (matches(pathname, "/staff") && role !== "staff") {
    return NextResponse.redirect(new URL(roleHome(role), req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
