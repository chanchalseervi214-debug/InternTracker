import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/components/auth-page";
import { pageHead } from "@/lib/head";
export const Route = createFileRoute("/login")({
  head: () => pageHead("Sign-in", "Secure account access for InternTrack."),
  component: () => <AuthPage mode="login" />,
});
