import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { toast } from "sonner";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AppShell } from "@/components/app-shell";
import { SidebarProvider } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { UiProvider } from "@/components/ui-context";
import { AuthProvider } from "@/lib/auth-context";
import { hydrateStore, STORAGE_KEY, useAppState, useStoreReadyFor } from "@/lib/store";
import { useAuth } from "@/lib/use-auth";

const APP_TITLE = "InternTrack — Smart Internship Application Tracker";
const APP_DESCRIPTION =
  "Organize internship applications, interviews, reminders and documents in one place, and see how your search is going.";

// Applies the saved theme before first paint so dark-mode users don't see a light flash.
const THEME_SCRIPT = `try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})||"{}");if(s.settings&&s.settings.theme==="dark")document.documentElement.classList.add("dark")}catch(e){}`;

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: APP_TITLE },
      { name: "description", content: APP_DESCRIPTION },
      { property: "og:title", content: APP_TITLE },
      { property: "og:description", content: APP_DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={200}>
        <SidebarProvider>
          <AuthProvider>
            <AuthRouteBoundary />
          </AuthProvider>
        </SidebarProvider>
      </TooltipProvider>
      <Toaster position="top-center" richColors />
    </QueryClientProvider>
  );
}

function AuthLoading() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4">
      <p
        role="status"
        aria-live="polite"
        className="rounded-2xl bg-card px-5 py-4 text-sm text-muted-foreground shadow-card"
      >
        Checking your session…
      </p>
    </main>
  );
}

function AuthRouteBoundary() {
  const { session, loading, error } = useAuth();
  const router = useRouter();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const userId = session?.user.id;
  const fullName = session?.user.user_metadata["full_name"];
  const profileName = typeof fullName === "string" ? fullName : "";
  const profileEmail = session?.user.email ?? "";
  const storeReady = useStoreReadyFor(userId);
  const { settings } = useAppState();
  const isAuthRoute = pathname === "/login" || pathname === "/signup";

  useEffect(() => {
    if (userId) {
      void hydrateStore(userId, { name: profileName, email: profileEmail }).catch((error: unknown) => {
        toast.error("Couldn't load your saved profile and applications.", {
          description: error instanceof Error ? error.message : "Please try reloading the page.",
        });
      });
    }
  }, [profileEmail, profileName, userId]);

  useEffect(() => {
    if (loading || error) return;
    if (session && isAuthRoute) void router.navigate({ to: "/" });
    else if (!session && !isAuthRoute) void router.navigate({ to: "/login" });
  }, [error, isAuthRoute, loading, router, session]);

  useEffect(() => {
    if (storeReady) document.documentElement.classList.toggle("dark", settings.theme === "dark");
  }, [settings.theme, storeReady]);

  if (loading) return <AuthLoading />;
  if (error) {
    return (
      <main className="flex min-h-svh items-center justify-center bg-background px-4">
        <div role="alert" className="max-w-md rounded-2xl bg-card p-6 text-center shadow-card">
          <h1 className="font-display text-xl font-medium">Couldn't check your session</h1>
          <p className="mt-2 text-sm text-muted-foreground">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-full bg-cta px-5 py-2.5 text-sm font-medium text-cta-foreground hover:bg-cta/85"
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  if (!session) {
    return isAuthRoute ? <Outlet /> : <AuthLoading />;
  }
  if (isAuthRoute || !storeReady) return <AuthLoading />;

  return (
    <UiProvider>
      <AppShell>
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <Outlet />
      </AppShell>
    </UiProvider>
  );
}
