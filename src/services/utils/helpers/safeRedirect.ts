/** Only allows same-site relative paths (prevents open redirects & backslash bypasses via `?callbackUrl=`). */
export function safeRedirect(url?: string | null, fallback = "/"): string {
  if (!url) return fallback;
  const trimmed = url.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    /[\\\r\n\t]/.test(trimmed)
  ) {
    return fallback;
  }
  try {
    const parsed = new URL(trimmed, "https://local.invalid");
    if (parsed.origin !== "https://local.invalid") return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
