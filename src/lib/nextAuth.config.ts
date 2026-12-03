import $SERVICE_REPOSITORY from "@/services/service.repo";
import type { NextAuthOptions } from "next-auth";
import Credentials from "next-auth/providers/credentials";

/** Matches BN-new-life-pharmacy default SESSION_TTL_MINUTES (480 min = 8h). */
const SESSION_SECONDS = 8 * 60 * 60;

export const nextAuthConfig: NextAuthOptions = {
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "text" },
        password: { label: "Password", type: "password" },
        challengeId: { label: "Challenge", type: "text" },
        otp: { label: "OTP", type: "text" },
      },
      authorize: async (credentials) => {
        // Mode 1: 2FA OTP completion
        if (credentials?.challengeId && credentials?.otp) {
          const res = await $SERVICE_REPOSITORY.Auth.verifyOtp({
            challengeId: credentials.challengeId,
            otp: credentials.otp,
          });
          if (!res.ok) {
            throw new Error(res.error.issues?.[0] ?? res.error.message);
          }
          const { access_token, expiresAt, user, redirectTo } = res.data.data;
          return {
            id: user._id,
            name: user.fullName,
            email: user.email,
            role: user.role,
            accessToken: access_token,
            sessionExpires: new Date(expiresAt).getTime(),
            redirectTo,
          };
        }

        // Mode 2: Email + Password sign-in (handles both direct session and MFA challenge)
        const res = await $SERVICE_REPOSITORY.Auth.login({
          email: credentials?.email ?? "",
          password: credentials?.password ?? "",
        });
        if (!res.ok) {
          throw new Error(res.error.issues?.[0] ?? res.error.message);
        }

        const payload = res.data.data;
        if (payload.mfaRequired) {
          // Signal the SigninForm to transition to Step 2 (6-digit OTP) without issuing a cookie yet
          throw new Error(`MFA_REQUIRED:${JSON.stringify(payload)}`);
        }

        const { access_token, expiresAt, user, redirectTo } = payload;
        return {
          id: user._id,
          name: user.fullName,
          email: user.email,
          role: user.role,
          accessToken: access_token,
          sessionExpires: new Date(expiresAt).getTime(),
          redirectTo,
        };
      },
    }),
  ],

  pages: { signIn: "/signin", error: "/signin" },

  session: { strategy: "jwt", maxAge: SESSION_SECONDS },
  jwt: { maxAge: SESSION_SECONDS },

  callbacks: {
    async jwt({ token, user }) {
      if (user?.accessToken) {
        return {
          ...token,
          userId: user.id,
          role: user.role,
          accessToken: user.accessToken,
          sessionExpires: user.sessionExpires,
          error: undefined,
        };
      }
      if (token.sessionExpires && Date.now() > token.sessionExpires) {
        return { ...token, accessToken: undefined, error: "SessionExpired" };
      }
      return token;
    },

    // Browser-readable session: backend accessToken is NEVER exposed here
    async session({ session, token }) {
      session.user = {
        id: token.userId ?? token.sub ?? "",
        name: (token.name as string) ?? "",
        email: (token.email as string) ?? "",
        role: token.role ?? "staff",
      };
      session.sessionExpires = token.sessionExpires;
      session.error = token.error;
      return session;
    },
  },
};
