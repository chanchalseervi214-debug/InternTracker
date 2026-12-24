import { Link, useRouterState } from "@tanstack/react-router";
import { addDays } from "date-fns";
import {
  Bell,
  CalendarDays,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings as SettingsIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import {
  ALL_NAV,
  MAIN_NAV,
  SETTINGS_NAV,
  TOOL_NAV,
  isActivePath,
  type NavItem,
} from "@/components/nav";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { useUi } from "@/components/ui-context";
import { fmtDate, fmtTime, initials, todayStr } from "@/lib/format";
import { useAppState } from "@/lib/store";
import { useAuth } from "@/lib/use-auth";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-9 shrink-0", className)} aria-hidden>
      <rect width="64" height="64" rx="16" className="fill-ink" />
      <path
        d="M18 44 30 32l7 7 11-17"
        fill="none"
        className="stroke-primary-soft"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="48" cy="22" r="5" className="fill-spark" />
    </svg>
  );
}

function UserAvatar({ className }: { className?: string }) {
  const { settings } = useAppState();
  return (
    <Avatar className={cn("size-10", className)}>
      {settings.photo && <AvatarImage src={settings.photo} alt="" />}
      <AvatarFallback className="bg-primary-soft text-xs font-bold text-foreground">
        {initials(settings.name || "You")}
      </AvatarFallback>
    </Avatar>
  );
}

function NavGroup({ label, items }: { label: string; items: NavItem[] }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { setOpenMobile } = useSidebar();
  return (
    <SidebarGroup>
      <SidebarGroupLabel className="px-3 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu className="gap-1.5">
          {items.map((item) => (
            <SidebarMenuItem key={item.url}>
              <SidebarMenuButton
                asChild
                isActive={isActivePath(pathname, item.url)}
                tooltip={item.title}
                className="h-11 rounded-xl px-3 text-[15px] data-[active=true]:shadow-card [&>svg]:size-[18px]"
              >
                <Link to={item.url} onClick={() => setOpenMobile(false)}>
                  <item.icon />
                  <span>{item.title}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

export function AppSidebar() {
  const { settings } = useAppState();
  const { setOpenMobile } = useSidebar();
  return (
    <Sidebar collapsible="icon" className="border-r-0!">
      <SidebarHeader className="px-3 pt-4">
        <Link
          to="/"
          onClick={() => setOpenMobile(false)}
          className="flex items-center gap-2.5 rounded-xl px-1 py-1 group-data-[collapsible=icon]:px-0"
        >
          <Logo className="group-data-[collapsible=icon]:size-8" />
          <span className="font-display text-xl font-medium tracking-tight group-data-[collapsible=icon]:hidden">
            InternTrack
          </span>
        </Link>
      </SidebarHeader>
      <SidebarContent className="px-1">
        <NavGroup label="Main" items={MAIN_NAV} />
        <NavGroup label="Tools" items={TOOL_NAV} />
      </SidebarContent>
      <SidebarFooter className="px-3 pb-4">
        <NavGroupFooter />
        <Link
          to="/settings"
          onClick={() => setOpenMobile(false)}
          aria-label="Profile settings"
          className="flex items-center gap-3 rounded-2xl border border-border bg-card p-2 transition-colors hover:bg-accent group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0"
        >
          <UserAvatar className="size-9 group-data-[collapsible=icon]:size-8" />
          <span className="min-w-0 group-data-[collapsible=icon]:hidden">
            <span className="block truncate text-sm font-semibold">
              {settings.name || "Your profile"}
            </span>
            <span className="block truncate text-xs text-muted-foreground">Profile settings</span>
          </span>
        </Link>
      </SidebarFooter>
    </Sidebar>
  );
}

function NavGroupFooter() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { setOpenMobile } = useSidebar();
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          asChild
          isActive={isActivePath(pathname, SETTINGS_NAV.url)}
          tooltip="Settings"
          className="h-11 rounded-xl px-3 text-[15px] data-[active=true]:shadow-card [&>svg]:size-[18px]"
        >
          <Link to="/settings" onClick={() => setOpenMobile(false)}>
            <SettingsIcon />
            <span>Settings</span>
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

function Notifications() {
  const { reminders, interviews, settings } = useAppState();
  const today = todayStr();
  const soon = todayStr(addDays(new Date(), 7));
  const items = [
    ...reminders
      .filter((r) => !r.completed && r.date <= soon)
      .map((r) => ({
        id: r.id,
        title: r.title,
        date: r.date,
        meta: r.date < today ? "Overdue" : r.date === today ? "Due today" : "Follow-up",
        overdue: r.date < today,
        to: "/reminders" as const,
      })),
    ...interviews
      .filter((i) => i.status === "upcoming" && i.date >= today && i.date <= soon)
      .map((i) => ({
        id: i.id,
        title: `${i.company} — ${i.round || "Interview"}`,
        date: i.date,
        meta: fmtTime(i.time),
        overdue: false,
        to: "/calendar" as const,
      })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="soft"
          size="icon"
          className="relative size-11 shrink-0"
          aria-label={`Notifications, ${items.length} items`}
        >
          <Bell />
          {items.length > 0 && (
            <span
              className="absolute right-2.5 top-2.5 size-2 rounded-full bg-spark ring-2 ring-card"
              aria-hidden
            />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 rounded-2xl p-0">
        <div className="border-b px-4 py-3">
          <p className="font-display text-base font-medium">Coming up</p>
          <p className="text-xs text-muted-foreground">Overdue items and the next 7 days</p>
        </div>
        {items.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            You're all caught up.
          </p>
        ) : (
          <ul className="max-h-80 overflow-y-auto p-2">
            {items.map((n) => (
              <li key={n.id}>
                <Link to={n.to} className="flex items-start gap-3 rounded-xl p-2 hover:bg-accent">
                  <span
                    className={cn(
                      "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg",
                      n.overdue
                        ? "bg-destructive/12 text-destructive"
                        : "bg-primary/12 text-primary",
                    )}
                  >
                    {n.to === "/calendar" ? (
                      <CalendarDays className="size-4" />
                    ) : (
                      <Bell className="size-4" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{n.title}</span>
                    <span
                      className={cn(
                        "block text-xs",
                        n.overdue ? "font-semibold text-destructive" : "text-muted-foreground",
                      )}
                    >
                      {fmtDate(n.date, settings.dateFormat)} · {n.meta}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}

function Topbar() {
  const ui = useUi();
  const { signOut } = useAuth();
  const { settings } = useAppState();

  async function logout() {
    try {
      await signOut();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't log out. Please try again.");
    }
  }

  return (
    <header className="sticky top-2 z-30 flex items-center gap-2 rounded-3xl bg-surface/90 p-2 shadow-card backdrop-blur-md md:top-3 md:gap-3 md:p-3">
      <SidebarTrigger className="size-11 shrink-0 rounded-full" />
      <button
        type="button"
        onClick={ui.openPalette}
        className="flex h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-full bg-card px-4 text-left text-sm text-muted-foreground transition-colors hover:bg-accent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring md:max-w-sm"
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="truncate">Search applications or type a command</span>
        <kbd className="ml-auto hidden rounded-lg bg-muted px-2 py-1 font-sans text-[11px] font-semibold text-muted-foreground sm:inline">
          Ctrl K
        </kbd>
      </button>
      <div className="ml-auto flex items-center gap-2">
        <Button
          variant="cta"
          className="h-11 px-3 sm:px-5"
          onClick={() => ui.openApplication()}
          aria-label="Add Application"
        >
          <Plus />
          <span className="hidden sm:inline">Add Application</span>
        </Button>
        <Notifications />
        <DropdownMenu>
          <DropdownMenuTrigger
            className="cursor-pointer rounded-full focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Account menu"
          >
            <UserAvatar className="size-11" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-2xl">
            <DropdownMenuLabel>
              <span className="block truncate">{settings.name || "Your profile"}</span>
              {settings.email && (
                <span className="block truncate text-xs font-normal text-muted-foreground">
                  {settings.email}
                </span>
              )}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/settings">Profile & settings</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/documents">My documents</Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={(event) => {
                event.preventDefault();
                void logout();
              }}
              className="text-destructive focus:text-destructive"
            >
              <LogOut /> Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

function MobileNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { toggleSidebar } = useSidebar();
  const moreActive =
    !MAIN_NAV.some((n) => isActivePath(pathname, n.url)) &&
    ALL_NAV.some((n) => isActivePath(pathname, n.url));
  const item =
    "flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-medium text-muted-foreground transition-colors";
  const active = "bg-card text-foreground shadow-card";
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-2 bottom-2 z-40 flex gap-1 rounded-3xl border border-border bg-surface/95 p-1.5 shadow-card backdrop-blur-md md:hidden"
    >
      {MAIN_NAV.map((n) => (
        <Link key={n.url} to={n.url} className={cn(item, isActivePath(pathname, n.url) && active)}>
          <n.icon className="size-5" aria-hidden />
          {n.short}
        </Link>
      ))}
      <button
        type="button"
        onClick={toggleSidebar}
        className={cn(item, "cursor-pointer", moreActive && active)}
      >
        <Menu className="size-5" aria-hidden />
        More
      </button>
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <div className="flex min-h-svh w-full">
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-2 pb-24 md:gap-3 md:p-3 md:pb-3 md:pl-0">
        <Topbar />
        <main
          key={pathname}
          className="page-enter min-w-0 flex-1 rounded-3xl bg-surface p-4 sm:p-6"
        >
          {children}
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
