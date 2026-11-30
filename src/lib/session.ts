import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isAdmin, type SessionUser } from "./permissions";

export type CurrentUser = SessionUser & { isAdmin: boolean };

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase();
  if (!email) return null;
  return { email, name: session?.user?.name ?? email, isAdmin: isAdmin(email) };
}

/** For pages: sends signed-out visitors to the sign-in page. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  return user;
}
