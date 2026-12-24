import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/components/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage, emailSchema, loginSchema, resetSchema, signupSchema } from "@/lib/auth-validation";

type Mode = "login" | "signup" | "forgot" | "reset";
const content = {
  login: { eyebrow: "WELCOME BACK", title: "Your next chapter starts here.", heading: "Sign in", description: "Welcome back. Let’s keep your journey moving.", button: "Login" },
  signup: { eyebrow: "A FRESH START", title: "Big ambitions. One little first step.", heading: "Create your account", description: "A new account for the opportunities ahead.", button: "Create Account" },
  forgot: { eyebrow: "WE’VE GOT YOU", title: "A small reset. A fresh perspective.", heading: "Forgot password?", description: "Enter your account email and we’ll send a reset link.", button: "Send reset link" },
  reset: { eyebrow: "BACK ON TRACK", title: "New password. Same possibilities.", heading: "Set a new password", description: "Choose a strong password to secure your account.", button: "Update password" },
};
function PasswordField({ id, label, value, onChange, autoComplete }: { id: string; label: string; value: string; onChange: (value: string) => void; autoComplete: string }) {
  const [visible, setVisible] = useState(false);
  return <div className="space-y-2"><Label htmlFor={id}>{label}</Label><div className="relative"><Input id={id} required maxLength={72} autoComplete={autoComplete} type={visible ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} className="h-12 rounded-xl bg-surface pr-12" /><button type="button" aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`} aria-pressed={visible} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-xl text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring" onClick={() => setVisible(!visible)}>{visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button></div></div>;
}
export function AuthPage({ mode }: { mode: Mode }) {
  const c = content[mode];
  const { session, ready, recovery, logout } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const canReset = ready && !!session && recovery;
  async function submit(e: FormEvent) {
    e.preventDefault(); setError(""); setSuccess("");
    const parsed = mode === "login" ? loginSchema.safeParse({ email, password }) : mode === "signup" ? signupSchema.safeParse({ name, email, password, confirm }) : mode === "forgot" ? emailSchema.safeParse(email) : resetSchema.safeParse({ password, confirm });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Check your details."); return; }
    if (mode === "reset" && !canReset) { setError("Open a valid password reset link from your email first."); return; }
    setBusy(true);
    try {
      if (mode === "login") {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (authError) { setError(authErrorMessage(authError, "Unable to sign in. Please try again.")); return; }
        await navigate({ to: "/", replace: true });
      } else if (mode === "signup") {
        const { data, error: authError } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin, data: { full_name: name.trim() } } });
        if (authError) { setError(authErrorMessage(authError, "Unable to create your account. Please try again.")); return; }
        if (data.user?.identities?.length === 0) { setSuccess("If this email already has an account, sign in or reset your password. Otherwise, check your inbox for a confirmation link."); }
        else if (data.session) await navigate({ to: "/", replace: true });
        else setSuccess("Check your email to confirm your account before signing in.");
        setPassword(""); setConfirm("");
      } else if (mode === "forgot") {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
        if (authError) { setError(authErrorMessage(authError, "Unable to send the reset email. Please try again.")); return; }
        setSuccess("If an account exists for this email, you’ll receive a password reset link. Check your inbox and spam folder.");
      } else {
        const { error: authError } = await supabase.auth.updateUser({ password });
        if (authError) { setError(authErrorMessage(authError, "Unable to update your password. Please request a new reset link.")); return; }
        await logout();
      }
    } catch { setError("We couldn’t connect. Check your connection and try again."); }
    finally { setBusy(false); }
  }
  return <div className="min-h-svh w-full p-3 sm:p-6 lg:p-8"><div className="mx-auto grid min-h-[calc(100svh-3rem)] max-w-7xl overflow-hidden rounded-[2rem] bg-card shadow-card lg:grid-cols-[1.05fr_1fr]">
    <aside className="relative flex flex-col justify-between overflow-hidden bg-glow p-7 text-primary-foreground sm:p-10 lg:p-12">
      <Link to="/" className="relative z-10 flex items-center gap-3 font-display text-2xl"><span className="flex size-10 items-center justify-center rounded-xl bg-primary-foreground/15"><Sparkles className="size-5" /></span>InternTrack</Link>
      <div className="relative z-10 py-10 lg:py-24"><p className="mb-5 text-xs font-semibold tracking-[0.25em] text-primary-foreground/70">{c.eyebrow}</p><h1 className="max-w-md text-4xl font-medium leading-[1.12] sm:text-5xl lg:text-6xl">{c.title}</h1><p className="mt-6 max-w-sm text-sm leading-7 text-primary-foreground/75">A little more clarity. A lot more possibility. Make room for what comes next.</p><div className="mt-8 inline-flex items-center gap-2 rounded-full border border-primary-foreground/20 px-4 py-2 text-xs"><ShieldCheck className="size-4" /> Real accounts. Secure sign-in.</div></div>
      <p className="relative z-10 text-xs text-primary-foreground/60">Your journey, one step at a time.</p><div aria-hidden className="pointer-events-none absolute -bottom-28 -right-24 size-96 rounded-full border-[50px] border-primary-foreground/5" />
    </aside>
    <main className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16"><div className="mx-auto w-full max-w-sm"><Link to="/" className="mb-10 inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />Back to website</Link><div className="mb-6 flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">{mode === "forgot" ? <Mail /> : <LockKeyhole />}</div><h2 className="text-3xl font-medium">{c.heading}</h2><p className="mb-8 mt-2 text-sm leading-6 text-muted-foreground">{c.description}</p>
    {ready && session && !recovery && (mode === "login" || mode === "signup") ? <div className="space-y-4"><p className="text-sm">You’re signed in as {session.user.email}.</p><Button asChild className="h-12 w-full rounded-full"><Link to="/">Continue to website<ArrowRight /></Link></Button><Button variant="soft" className="w-full" onClick={() => void logout().catch(() => setError("Unable to sign out. Please try again."))}>Sign out</Button>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}</div> : <form onSubmit={(e) => void submit(e)} noValidate className="space-y-5">
      {mode === "signup" && <div className="space-y-2"><Label htmlFor="auth-name">Full name</Label><Input id="auth-name" required autoComplete="name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className="h-12 rounded-xl bg-surface" /></div>}
      {mode !== "reset" && <div className="space-y-2"><Label htmlFor="auth-email">Email address</Label><Input id="auth-email" required type="email" autoComplete="email" maxLength={255} placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 rounded-xl bg-surface" /></div>}
      {mode !== "forgot" && <PasswordField id="auth-password" label={mode === "reset" ? "New password" : "Password"} value={password} onChange={setPassword} autoComplete={mode === "login" ? "current-password" : "new-password"} />}
      {(mode === "signup" || mode === "reset") && <><PasswordField id="auth-confirm" label="Confirm password" value={confirm} onChange={setConfirm} autoComplete="new-password" /><p className="text-xs text-muted-foreground">Use 8–72 characters for your password.</p></>}
      {mode === "login" && <div className="flex items-center justify-between gap-3 text-xs"><span className="flex items-center gap-1.5 text-muted-foreground"><ShieldCheck className="size-3.5" />Session remembered securely</span><Link to="/forgot-password" className="font-semibold text-primary hover:underline">Forgot password?</Link></div>}
      {mode === "reset" && ready && !canReset && <p role="alert" className="rounded-xl bg-muted p-3 text-sm">Open the reset link from your email. <Link to="/forgot-password" className="text-primary underline">Request a new link</Link></p>}
      {error && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}{success && <p role="status" className="rounded-xl bg-success/10 p-4 text-sm leading-6 text-success">{success}</p>}
      <Button type="submit" disabled={busy || !ready || (mode === "reset" && !canReset)} variant="cta" className="h-12 w-full rounded-full">{busy ? "Please wait…" : c.button}<ArrowRight className="size-4" /></Button>
      <p className="pt-2 text-center text-sm text-muted-foreground">{mode === "login" ? <>New here? <Link to="/signup" className="font-semibold text-primary">Create an account</Link></> : mode === "signup" ? <>Already have an account? <Link to="/login" className="font-semibold text-primary">Sign in</Link></> : <Link to="/login" className="font-semibold text-primary">Back to sign in</Link>}</p>
    </form>}
    <p className="mt-8 border-t pt-5 text-center text-xs leading-5 text-muted-foreground">Account access is secure. Your existing tracker data remains saved in this browser, not synced to your account.</p></div></main>
  </div></div>;
}
