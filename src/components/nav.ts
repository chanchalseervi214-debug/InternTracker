import {
  BellRing,
  Briefcase,
  CalendarDays,
  ChartColumn,
  FolderOpen,
  GraduationCap,
  LayoutGrid,
  Settings,
  SquareKanban,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  title: string;
  short: string;
  url:
    | "/"
    | "/applications"
    | "/calendar"
    | "/pipeline"
    | "/analytics"
    | "/reminders"
    | "/preparation"
    | "/documents"
    | "/settings";
  icon: LucideIcon;
}

export const MAIN_NAV: NavItem[] = [
  { title: "Dashboard", short: "Home", url: "/", icon: LayoutGrid },
  { title: "My Applications", short: "Applications", url: "/applications", icon: Briefcase },
  { title: "Interview Calendar", short: "Calendar", url: "/calendar", icon: CalendarDays },
  { title: "Application Pipeline", short: "Pipeline", url: "/pipeline", icon: SquareKanban },
];
export const TOOL_NAV: NavItem[] = [
  { title: "Analytics & Reports", short: "Analytics", url: "/analytics", icon: ChartColumn },
  { title: "Reminders & Follow-ups", short: "Reminders", url: "/reminders", icon: BellRing },
  { title: "Interview Preparation", short: "Preparation", url: "/preparation", icon: GraduationCap },
  { title: "Document Manager", short: "Documents", url: "/documents", icon: FolderOpen },
];
export const SETTINGS_NAV: NavItem = { title: "Settings", short: "Settings", url: "/settings", icon: Settings };
export const ALL_NAV = [...MAIN_NAV, ...TOOL_NAV, SETTINGS_NAV];

export const isActivePath = (pathname: string, url: string) =>
  url === "/" ? pathname === "/" : pathname === url || pathname.startsWith(`${url}/`);
