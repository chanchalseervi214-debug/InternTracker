import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/components/auth-page";
import { pageHead } from "@/lib/head";
export const Route = createFileRoute("/forgot-password")({
  head: () => pageHead("Password-recovery", "Secure account access for InternTrack."),
  component: () => <AuthPage mode="forgot" />,
});
