import "next-auth";
import "next-auth/jwt";
import type { RoleType } from "./enums";

declare module "next-auth" {
  interface User {
    id: string;
    name: string;
    email: string;
    role: RoleType;
    accessToken?: string;
    sessionExpires?: number;
    redirectTo?: string;
  }

  interface Session {
    user: {
      id: string;
      name: string;
      email: string;
      role: RoleType;
    };
    sessionExpires?: number;
    error?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    userId?: string;
    role?: RoleType;
    accessToken?: string;
    sessionExpires?: number;
    error?: string;
  }
}
