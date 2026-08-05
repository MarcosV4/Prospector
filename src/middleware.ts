import { NextRequest, NextResponse } from "next/server";

// Puerta de contraseña compartida. Si APP_PASSWORD no está configurada, el
// middleware deja pasar todo — así el sitio funciona sin login mientras no
// haga falta, y basta con poner la variable en Vercel para activarlo el día
// que sí haga falta, sin tocar código.
export const COOKIE_NAME = "prospector_auth";

// Web Crypto (no Node crypto): el middleware corre en Edge Runtime.
export async function hashPassword(pw: string): Promise<string> {
  const data = new TextEncoder().encode(pw);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function middleware(req: NextRequest) {
  const appPassword = process.env.APP_PASSWORD;
  if (!appPassword) return NextResponse.next();

  const { pathname } = req.nextUrl;
  if (
    pathname.startsWith("/login") ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon")
  ) {
    return NextResponse.next();
  }

  const cookie = req.cookies.get(COOKIE_NAME)?.value;
  const expected = await hashPassword(appPassword);
  if (cookie === expected) return NextResponse.next();

  const loginUrl = new URL("/login", req.url);
  loginUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
