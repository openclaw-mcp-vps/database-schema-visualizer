import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

const demoEmail = process.env.DEMO_USER_EMAIL?.toLowerCase() ?? "admin@dbvizpro.com";
const demoPassword = process.env.DEMO_USER_PASSWORD ?? "ChangeMeNow123!";

export const { handlers, auth, signIn, signOut } = NextAuth({
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials) => {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) {
          return null;
        }

        const email = parsed.data.email.toLowerCase();
        const password = parsed.data.password;

        if (email !== demoEmail || password !== demoPassword) {
          return null;
        }

        return {
          id: email,
          email,
          name: "DBViz Pro User",
        };
      },
    }),
  ],
  callbacks: {
    jwt: async ({ token, user }) => {
      if (user?.email) {
        token.email = user.email;
      }
      return token;
    },
    session: async ({ session, token }) => {
      if (session.user && token.email) {
        session.user.email = token.email;
      }
      return session;
    },
  },
  trustHost: true,
});
