import { z } from "zod";

export const emailSchema = z.string().trim().email("Enter a valid email address.").max(255);
export const passwordSchema = z.string().min(8, "Use at least 8 characters.").max(72, "Use no more than 72 characters.");
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password.").max(72) });
export const signupSchema = z.object({
  name: z.string().trim().min(1, "Enter your full name.").max(100),
  email: emailSchema,
  password: passwordSchema,
  confirm: z.string(),
}).refine((data) => data.password === data.confirm, { message: "Passwords do not match.", path: ["confirm"] });
export const resetSchema = z.object({ password: passwordSchema, confirm: z.string() })
  .refine((data) => data.password === data.confirm, { message: "Passwords do not match.", path: ["confirm"] });

export function authErrorMessage(error: { code?: string | undefined; message: string }, fallback: string): string {
  switch (error.code) {
    case "invalid_credentials": return "The email or password is incorrect. Please try again.";
    case "email_not_confirmed": return "Please confirm your email before signing in.";
    case "user_already_exists": case "email_exists": return "An account with this email already exists. Sign in or reset your password.";
    case "over_request_rate_limit": case "over_email_send_rate_limit": return "Too many attempts. Please try again later.";
    case "weak_password": return "Choose a stronger password with at least 8 characters.";
    case "same_password": return "Choose a password different from your current password.";
    case "otp_expired": return "This link has expired. Request a new password reset email.";
    default: return fallback;
  }
}
