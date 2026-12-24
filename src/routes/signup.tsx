import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { AuthLayout } from "@/components/auth-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isPasswordValid, passwordRules } from "@/lib/password-validation";
import { pageHead } from "@/lib/head";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/use-auth";

export const Route = createFileRoute("/signup")({
  head: () => pageHead("Sign up", "Create an InternTrack account."),
  component: SignupPage,
});

const RULE_LABELS = [
  ["length", "At least 8 characters"],
  ["uppercase", "One uppercase letter"],
  ["lowercase", "One lowercase letter"],
  ["number", "One number"],
  ["special", "One special character"],
  ["matching", "Passwords match"],
] as const;

function SignupPage() {
  const { signUp } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [error, setError] = useState("");
  const [confirmationSent, setConfirmationSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const rules = passwordRules(password, confirmation);
  const validPassword = isPasswordValid(rules);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!name.trim()) {
      setError("Enter your full name.");
      return;
    }
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (!validPassword) {
      setError("Meet every password requirement before creating your account.");
      return;
    }

    setSubmitting(true);
    try {
      const needsEmailConfirmation = await signUp(name.trim(), cleanEmail, password);
      setConfirmationSent(needsEmailConfirmation);
    } catch (authError) {
      setError(
        authError instanceof Error
          ? authError.message
          : "We couldn't create your account. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title={confirmationSent ? "Check your email" : "Create your account"}
      description={
        confirmationSent
          ? "We sent you a confirmation link. Confirm your email, then log in to start tracking."
          : "Keep your internship applications, interviews and reminders together."
      }
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Log in
          </Link>
        </>
      }
    >
      {confirmationSent ? (
        <div
          role="status"
          className="rounded-2xl border border-success/30 bg-success/10 p-4 text-sm"
        >
          A confirmation message was requested for{" "}
          <span className="font-semibold">{email.trim()}</span>.
        </div>
      ) : (
        <form onSubmit={(event) => void submit(event)} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="signup-name">Full name</Label>
            <Input
              id="signup-name"
              autoComplete="name"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="h-11 rounded-xl bg-background"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="signup-email">Email</Label>
            <Input
              id="signup-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="h-11 rounded-xl bg-background"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="signup-password">Password</Label>
            <div className="relative">
              <Input
                id="signup-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="h-11 rounded-xl bg-background pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPassword((shown) => !shown)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-2 flex w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="signup-confirm-password">Confirm password</Label>
            <div className="relative">
              <Input
                id="signup-confirm-password"
                type={showConfirmation ? "text" : "password"}
                autoComplete="new-password"
                required
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                className="h-11 rounded-xl bg-background pr-12"
              />
              <button
                type="button"
                onClick={() => setShowConfirmation((shown) => !shown)}
                aria-label={
                  showConfirmation ? "Hide confirmation password" : "Show confirmation password"
                }
                className="absolute inset-y-0 right-2 flex w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                {showConfirmation ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>
          <ul
            aria-label="Password requirements"
            className="grid grid-cols-1 gap-1.5 rounded-2xl bg-muted p-3 text-xs sm:grid-cols-2"
          >
            {RULE_LABELS.map(([key, label]) => (
              <li
                key={key}
                className={cn(
                  "flex items-center gap-2",
                  rules[key] ? "font-medium text-success" : "text-muted-foreground",
                )}
              >
                <Check className={cn("size-3.5", !rules[key] && "opacity-30")} aria-hidden />
                {label}
              </li>
            ))}
          </ul>
          {error && (
            <p
              role="alert"
              className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive"
            >
              {error}
            </p>
          )}
          <Button
            type="submit"
            variant="cta"
            className="h-11 w-full"
            disabled={submitting || !validPassword}
          >
            {submitting ? "Creating account…" : "Create account"}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
