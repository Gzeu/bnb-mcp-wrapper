import { getServerSession, type NextAuthOptions } from "next-auth";
import Credentials from "next-auth/providers/credentials";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  providers: [
    Credentials({
      name: "Dev Login",
      credentials: { code: { label: "Code", type: "password" } },
      async authorize(credentials) {
        const expected = process.env.DEV_LOGIN_CODE || "dev-1234";
        if (credentials?.code === expected) {
          return { id: "dev", name: "Developer", email: "dev@example.com" } as any;
        }
        return null;
      }
    })
  ],
  secret: process.env.NEXTAUTH_SECRET
};

export function getAuthSession(req: any, res: any) {
  return getServerSession(req, res, authOptions);
}