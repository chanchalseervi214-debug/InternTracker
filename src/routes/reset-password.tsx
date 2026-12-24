import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/components/auth-page";
import { pageHead } from "@/lib/head";
export const Route = createFileRoute("/reset-password")({
  head: () => pageHead("Reset-password", "Secure account access for InternTrack."),
  component: () => <AuthPage mode="reset" />,
});
