import { DefaultSession } from "next-auth";

import type { RoleKey } from "@/lib/auth/roles";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      tenantId: string;
      activeOutletId: string | null;
      role: RoleKey | null;
    } & DefaultSession["user"];
  }

  interface User {
    tenantId: string;
    activeOutletId: string | null;
    role?: RoleKey | null;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    userId: string;
    tenantId: string;
    activeOutletId: string | null;
    role?: RoleKey | null;
  }
}
