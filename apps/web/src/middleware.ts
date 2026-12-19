// Live mode only: Supabase access tokens last an hour. Before one runs out, swap the refresh token for a new pair,
// so staff stay signed in through a whole shift. Server components cannot set cookies, so this happens here.
import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, REFRESH_COOKIE, REFRESH_MAX_AGE, cookieOptions, refreshTokens, secondsLeft } from "@/lib/auth.ts";

export async function middleware(req: NextRequest): Promise<NextResponse> {
  if (!process.env.DATABASE_URL) return NextResponse.next();
  const access = req.cookies.get(ACCESS_COOKIE)?.value;
  const refresh = req.cookies.get(REFRESH_COOKIE)?.value;
  if (!refresh || (access && secondsLeft(access) > 120)) return NextResponse.next();

  const t = await refreshTokens(refresh);
  if (!t) {
    const res = NextResponse.next();
    res.cookies.delete(ACCESS_COOKIE);
    res.cookies.delete(REFRESH_COOKIE);
    return res;
  }
  // Hand the new token to this request too, then store both in the browser.
  req.cookies.set(ACCESS_COOKIE, t.access_token);
  req.cookies.set(REFRESH_COOKIE, t.refresh_token);
  const res = NextResponse.next({ request: { headers: req.headers } });
  res.cookies.set(ACCESS_COOKIE, t.access_token, cookieOptions(t.expires_in));
  res.cookies.set(REFRESH_COOKIE, t.refresh_token, cookieOptions(REFRESH_MAX_AGE));
  return res;
}

export const config = {
  runtime: "nodejs",
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
