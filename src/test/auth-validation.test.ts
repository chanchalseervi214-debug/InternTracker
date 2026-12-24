import { describe, expect, it } from "vitest";
import { authErrorMessage, emailSchema, loginSchema, resetSchema, signupSchema } from "@/lib/auth-validation";
describe("Email authentication rules", () => {
  it("requires valid email credentials", () => { expect(loginSchema.safeParse({ email: "not-email", password: "secret" }).success).toBe(false); expect(emailSchema.parse("  person@example.com  ")).toBe("person@example.com"); });
  it("requires signup password confirmation to match", () => { expect(signupSchema.safeParse({ name: "Full Name", email: "person@example.com", password: "password123", confirm: "different" }).success).toBe(false); });
  it("rejects weak reset passwords", () => { expect(resetSchema.safeParse({ password: "short", confirm: "short" }).success).toBe(false); });
  it("accepts matching strong passwords", () => { expect(resetSchema.safeParse({ password: "strongpassword123", confirm: "strongpassword123" }).success).toBe(true); });
  it("handles invalid credentials", () => { expect(authErrorMessage({ code: "invalid_credentials", message: "internal" }, "fallback")).toBe("The email or password is incorrect. Please try again."); });
  it("handles duplicate registrations", () => { expect(authErrorMessage({ code: "user_already_exists", message: "internal" }, "fallback")).toContain("already exists"); });
  it("requires email verification when the provider does", () => { expect(authErrorMessage({ code: "email_not_confirmed", message: "internal" }, "fallback")).toContain("confirm your email"); });
});
