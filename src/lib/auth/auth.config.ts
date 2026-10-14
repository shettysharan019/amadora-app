import type { NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";

/**
 * Google is only how a backup is found again on a new phone. Signing in creates an account row
 * and nothing else; the app works fully without it. 90 days rolling, because people open a
 * workout app every day and should never be asked to sign in again mid-routine.
 */
export const authConfig = {
  providers: [Google],
  pages: { signIn: "/welcome", error: "/settings" },
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 90 },
  trustHost: true,
  callbacks: {
    async session({ session, token }) {
      if (token.uid) session.user.id = token.uid as string;
      return session;
    },
  },
} satisfies NextAuthConfig;
