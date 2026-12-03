import NextAuth from "next-auth";
import { nextAuthConfig } from "@/lib/nextAuth.config";

const handler = NextAuth(nextAuthConfig);

export { handler as GET, handler as POST };
