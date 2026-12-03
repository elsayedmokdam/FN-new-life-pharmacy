import type { JWT } from "next-auth/jwt";

/**
 * Reads the NextAuth session cookie on the server and returns its decoded payload.
 * The backend opaque session token (`accessToken`) lives ONLY in this httpOnly cookie.
 */
export async function getMyToken(): Promise<JWT | null> {
  const { cookies, headers } = await import("next/headers");
  const { getToken } = await import("next-auth/jwt");

  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);

  const decoded = await getToken({
    req: {
      headers: Object.fromEntries(headerStore.entries()),
      cookies: Object.fromEntries(
        cookieStore.getAll().map((c) => [c.name, c.value]),
      ),
    } as any,
    secret: process.env.NEXTAUTH_SECRET,
  });

  if (!decoded || !decoded.accessToken || decoded.error) return null;
  if (decoded.sessionExpires && Date.now() > decoded.sessionExpires)
    return null;
  return decoded;
}

/** Shortcut used by every protected service. */
export async function getAccessToken(): Promise<string | undefined> {
  const decoded = await getMyToken();
  return decoded?.accessToken;
}
