import { describe, expect, it } from "vitest";
import { canEdit, isAdmin, isEmailDomainAllowed } from "@/lib/permissions";

const admins = ["ronald@formsteel.co.nz"];

describe("permissions", () => {
  it("lets the uploader edit their own recording", () => {
    expect(canEdit({ email: "rep@formsteel.co.nz", name: "Rep" }, { owner_email: "rep@formsteel.co.nz" }, admins)).toBe(true);
  });

  it("stops other users editing someone else's recording", () => {
    expect(canEdit({ email: "other@formsteel.co.nz", name: "O" }, { owner_email: "rep@formsteel.co.nz" }, admins)).toBe(false);
  });

  it("lets the administrator edit any recording, regardless of email case", () => {
    expect(canEdit({ email: "Ronald@FormSteel.co.nz", name: "R" }, { owner_email: "rep@formsteel.co.nz" }, admins)).toBe(true);
    expect(isAdmin("RONALD@formsteel.co.nz", admins)).toBe(true);
    expect(isAdmin("rep@formsteel.co.nz", admins)).toBe(false);
  });

  it("defaults the administrator to ronald@formsteel.co.nz", () => {
    expect(isAdmin("ronald@formsteel.co.nz")).toBe(true);
  });

  it("restricts sign-in domains only when configured", () => {
    expect(isEmailDomainAllowed("a@anything.com", [])).toBe(true);
    expect(isEmailDomainAllowed("a@formsteel.co.nz", ["formsteel.co.nz"])).toBe(true);
    expect(isEmailDomainAllowed("a@gmail.com", ["formsteel.co.nz"])).toBe(false);
  });
});
