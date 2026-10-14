import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth/auth.config";
import { db, schema } from "@/lib/server/db";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, account, profile }) {
      // `account` is only present on the sign-in request itself.
      if (account?.provider === "google" && account.providerAccountId) {
        const email = profile?.email ?? token.email ?? "";
        const name = profile?.name ?? token.name ?? email.split("@")[0];
        const [row] = await db()
          .insert(schema.users)
          .values({ googleSub: account.providerAccountId, email, name })
          .onConflictDoUpdate({ target: schema.users.googleSub, set: { email } })
          .returning({ id: schema.users.id });
        token.uid = row.id;
      }
      return token;
    },
  },
});

/** The signed-in user's id, or null. Every API route goes through this. */
export async function currentUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}
