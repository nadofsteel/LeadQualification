import NextAuth from "next-auth";
import type { Provider } from "next-auth/providers";
import Credentials from "next-auth/providers/credentials";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import { config } from "@/lib/config";
import { isEmailDomainAllowed } from "@/lib/permissions";
import { upsertUser } from "@/lib/recordings";

const providers: Provider[] = [
  MicrosoftEntraID({
    // Reads AUTH_MICROSOFT_ENTRA_ID_ID / _SECRET / _ISSUER from the environment.
    // Skip the provider's default profile-photo download to keep the session cookie small.
    profile(profile) {
      return {
        id: profile.sub,
        name: profile.name,
        email: (profile.email ?? profile.preferred_username ?? "").toLowerCase(),
      };
    },
  }),
];

if (config.devLogin) {
  providers.push(
    Credentials({
      id: "dev-login",
      name: "Development login",
      credentials: { email: { label: "Email" }, name: { label: "Name" } },
      authorize(credentials) {
        const email = String(credentials?.email ?? "").trim().toLowerCase();
        if (!email.includes("@")) return null;
        return { id: email, email, name: String(credentials?.name || email.split("@")[0]) };
      },
    }),
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  session: { strategy: "jwt" },
  pages: { signIn: "/signin" },
  callbacks: {
    signIn({ user }) {
      const email = user.email?.toLowerCase();
      if (!email || !isEmailDomainAllowed(email)) return "/signin?error=AccessDenied";
      upsertUser(email, user.name ?? email);
      return true;
    },
  },
});
