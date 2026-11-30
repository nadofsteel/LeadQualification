import { config } from "./config";

export type SessionUser = { email: string; name: string };

export function isAdmin(email: string, adminEmails = config.adminEmails): boolean {
  return adminEmails.includes(email.toLowerCase());
}

/** Everyone signed in can view everything; only the uploader or an admin can change a recording. */
export function canEdit(
  user: SessionUser,
  recording: { owner_email: string },
  adminEmails = config.adminEmails,
): boolean {
  return (
    recording.owner_email.toLowerCase() === user.email.toLowerCase() ||
    isAdmin(user.email, adminEmails)
  );
}

export function isEmailDomainAllowed(
  email: string,
  allowedDomains = config.allowedEmailDomains,
): boolean {
  if (allowedDomains.length === 0) return true;
  const domain = email.toLowerCase().split("@")[1] ?? "";
  return allowedDomains.includes(domain);
}
