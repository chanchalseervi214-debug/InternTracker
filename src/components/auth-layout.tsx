import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Logo } from "@/components/app-shell";

export function AuthLayout({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <main className="flex min-h-svh w-full items-center justify-center px-4 py-10">
      <section className="w-full max-w-md rounded-3xl bg-card p-6 text-card-foreground shadow-card sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <Logo />
          <span className="font-display text-xl font-medium tracking-tight">InternTrack</span>
        </div>
        <header className="mb-6">
          <h1 className="text-3xl font-medium tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </header>
        {children}
        <div className="mt-6 border-t pt-5 text-center text-sm text-muted-foreground">{footer}</div>
        <p className="mt-5 text-center text-xs text-muted-foreground">
          <Link to="/" className="rounded font-medium text-primary hover:underline">
            Internship Tracker
          </Link>
        </p>
      </section>
    </main>
  );
}
