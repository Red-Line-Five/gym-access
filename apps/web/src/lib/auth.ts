// Supabase Auth over its REST API (email + password). No browser code: the tokens live in httpOnly cookies.
// Safe for the middleware (edge) runtime: only fetch and atob.

export const ACCESS_COOKIE = "gym_at";
export const REFRESH_COOKIE = "gym_rt";

export interface Tokens { access_token: string; refresh_token: string; expires_in: number }
export interface AuthUser { id: string; email: string | null }

function env(): { url: string; key: string } {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be set in live mode");
  return { url: url.replace(/\/+$/, ""), key };
}

async function tokenRequest(grant: "password" | "refresh_token", body: Record<string, string>): Promise<Tokens | { error: string }> {
  const { url, key } = env();
  const res = await fetch(`${url}/auth/v1/token?grant_type=${grant}`, {
    method: "POST",
    headers: { apikey: key, "content-type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as Partial<Tokens> & { error_description?: string; msg?: string; error?: string };
  if (!res.ok || !data.access_token || !data.refresh_token) {
    return { error: data.error_description ?? data.msg ?? data.error ?? `Sign-in failed (${res.status})` };
  }
  return { access_token: data.access_token, refresh_token: data.refresh_token, expires_in: data.expires_in ?? 3600 };
}

export function signInWithPassword(email: string, password: string): Promise<Tokens | { error: string }> {
  return tokenRequest("password", { email, password });
}

export async function refreshTokens(refreshToken: string): Promise<Tokens | null> {
  const r = await tokenRequest("refresh_token", { refresh_token: refreshToken });
  return "error" in r ? null : r;
}

export async function signOut(accessToken: string): Promise<void> {
  const { url, key } = env();
  await fetch(`${url}/auth/v1/logout`, { method: "POST", headers: { apikey: key, authorization: `Bearer ${accessToken}` }, cache: "no-store" }).catch(() => undefined);
}

// Supabase checks the token (signature, expiry, revoked session). Cached for a minute per token.
const seen = new Map<string, { user: AuthUser; until: number }>();

export async function userFromToken(accessToken: string): Promise<AuthUser | null> {
  const hit = seen.get(accessToken);
  if (hit && hit.until > Date.now()) return hit.user;
  const { url, key } = env();
  const res = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, authorization: `Bearer ${accessToken}` }, cache: "no-store" });
  if (!res.ok) return null;
  const data = (await res.json()) as { id?: string; email?: string };
  if (!data.id) return null;
  const user = { id: data.id, email: data.email ?? null };
  if (seen.size > 500) seen.clear();
  seen.set(accessToken, { user, until: Date.now() + 60_000 });
  return user;
}

/** Seconds until the token expires (from its own exp claim; not a security check). */
export function secondsLeft(accessToken: string): number {
  try {
    const part = accessToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(part.padEnd(part.length + ((4 - (part.length % 4)) % 4), "="))) as { exp?: number };
    return typeof exp === "number" ? exp - Math.floor(Date.now() / 1000) : 0;
  } catch {
    return 0;
  }
}

export const cookieOptions = (maxAgeSeconds: number) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: maxAgeSeconds,
});
export const REFRESH_MAX_AGE = 60 * 60 * 24 * 30;
