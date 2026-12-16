import { NextResponse } from "next/server";
import NextAuth from "next-auth";
import type { NextAuthRequest } from "next-auth";

import { authConfig } from "./auth.config";
import { canAccessRole } from "@/lib/auth/roles";

const { auth } = NextAuth(authConfig);

function deniedRedirect(request: NextAuthRequest, pathname: string): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = "/dashboard/akses-ditolak";
  url.search = "";
  url.searchParams.set("dari", pathname);
  return NextResponse.redirect(url);
}

export const middleware = auth((request: NextAuthRequest) => {
  const { pathname } = request.nextUrl;
  const session = request.auth;

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);

  /*
   * /login dan halaman 403 dikecualikan dari seluruh pemeriksaan role agar
   * redirect "akses ditolak" tidak pernah memantul kembali ke dirinya sendiri.
   */
  if (pathname === "/login" || pathname === "/dashboard/akses-ditolak") {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  if (pathname.startsWith("/dashboard")) {
    if (!session?.user) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.search = "";
      return NextResponse.redirect(loginUrl);
    }

    if (!canAccessRole(session.user.role ?? null, pathname)) {
      return deniedRedirect(request, pathname);
    }

    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  return NextResponse.next({ request: { headers: requestHeaders } });
});

export const config = {
  matcher: ["/dashboard/:path*", "/login"],
};
