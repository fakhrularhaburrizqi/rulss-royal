import type { NextAuthConfig } from "next-auth";

import type { RoleKey } from "@/lib/auth/roles";

export const authConfig: NextAuthConfig = {
  pages: {
    signIn: "/login",
  },
  providers: [],
  callbacks: {
    /*
     * The edge middleware instance builds its own session from the JWT cookie,
     * so the role claim has to be copied here as well as in auth.ts.
     */
    session({ session, token }) {
      if (session.user) {
        session.user.role = (token.role as RoleKey | null | undefined) ?? null;
      }
      return session;
    },
  },
};
