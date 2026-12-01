export const DEFAULT_NEXT = "/profile/edit";

/**
 * Validates a post-login return path (the `?next=` query param).
 * Only same-site relative paths are allowed — anything else (absolute URLs,
 * protocol-relative `//host`, backslash tricks, control characters) falls back
 * to the default so a crafted link can't bounce someone to another site.
 */
export function safeNextPath(raw: string | null | undefined, fallback: string = DEFAULT_NEXT): string {
  if (!raw) return fallback;
  if (!raw.startsWith("/")) return fallback;
  if (raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(raw)) return fallback;
  return raw;
}

/** Builds `/auth/<page>` with the return path attached when there is a non-default one. */
export function authHref(page: "login" | "signup", next: string): string {
  return next === DEFAULT_NEXT ? `/auth/${page}` : `/auth/${page}?next=${encodeURIComponent(next)}`;
}
