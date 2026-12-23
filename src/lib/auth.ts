import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validation";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: "ADMIN" | "CASHIER";
    } & DefaultSession["user"];
  }

  interface User {
    role: "ADMIN" | "CASHIER";
    active: boolean;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const input = loginSchema.safeParse(credentials);
        if (!input.success) return null;

        const user = await prisma.user.findUnique({
          where: { email: input.data.email.toLowerCase() },
        });
        if (!user?.active) return null;

        const valid = await compare(input.data.password, user.passwordHash);
        if (!valid) return null;

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          active: user.active,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = String(user.id);
        token.role = user.role;
        token.active = user.active;
      }
      if (typeof token.id === "string") {
        const account = await prisma.user.findUnique({
          where: { id: token.id },
          select: { role: true, active: true },
        });
        if (!account?.active) return null;
        token.role = account.role;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.id);
        session.user.role = token.role as "ADMIN" | "CASHIER";
      }
      return session;
    },
  },
});
