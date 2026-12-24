import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/components/auth-page";
import { pageHead } from "@/lib/head";
export const Route = createFileRoute("/signup")({
  head: () => pageHead("Sign-up", "Secure account access for InternTrack."),
  component: () => <AuthPage mode="signup" />,
});
