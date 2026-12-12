import { useNavigate } from "@tanstack/react-router";
import { BellPlus, CalendarPlus, Plus } from "lucide-react";
import { CompanyAvatar } from "@/components/common";
import { ALL_NAV } from "@/components/nav";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useUi } from "@/components/ui-context";
import { useAppState } from "@/lib/store";

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { applications } = useAppState();
  const navigate = useNavigate();
  const ui = useUi();
  const run = (fn: () => void) => {
    onOpenChange(false);
    fn();
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Search applications, pages and actions…" />
      <CommandList>
        <CommandEmpty>Nothing matches that search.</CommandEmpty>
        <CommandGroup heading="Quick actions">
          <CommandItem onSelect={() => run(() => ui.openApplication())}>
            <Plus /> Add application
          </CommandItem>
          <CommandItem onSelect={() => run(() => ui.openInterview())}>
            <CalendarPlus /> Add interview
          </CommandItem>
          <CommandItem onSelect={() => run(() => ui.openReminder())}>
            <BellPlus /> Add reminder
          </CommandItem>
        </CommandGroup>
        <CommandGroup heading="Pages">
          {ALL_NAV.map((n) => (
            <CommandItem key={n.url} value={`page ${n.title}`} onSelect={() => run(() => void navigate({ to: n.url }))}>
              <n.icon /> {n.title}
            </CommandItem>
          ))}
        </CommandGroup>
        {applications.length > 0 && (
          <CommandGroup heading="Applications">
            {applications.map((a) => (
              <CommandItem
                key={a.id}
                value={`${a.company} ${a.role} ${a.id}`}
                onSelect={() => run(() => void navigate({ to: "/applications/$id", params: { id: a.id } }))}
              >
                <CompanyAvatar name={a.company} className="size-7 rounded-lg text-[10px]" />
                <span className="truncate">
                  {a.company} <span className="text-muted-foreground">· {a.role}</span>
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}
