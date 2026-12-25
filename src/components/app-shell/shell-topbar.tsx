"use client";

import Form from "next/form";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import {
  IconBell,
  IconBook2,
  IconBuildingStore,
  IconCheck,
  IconChevronDown,
  IconFileInvoice,
  IconLogout,
  IconMessageHeart,
  IconSearch,
  IconUserCircle,
  IconUsers,
} from "@tabler/icons-react";

import { BrandLogo } from "@/components/brand-logo";
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/components/account/user-avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Shortcut } from "@/components/shortcut"
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAccount } from "@/components/account/account-provider";
import { useCustomerSignOut } from "@/components/account/account-menu";
import { ActivityMenu } from "@/components/activity/activity-menu";
import { useWorkspaceSwitch } from "@/components/account/workspace-selector";
import { useServiceUpdates } from "@/components/service-space/updates";
import { workspaceLabel } from "@/lib/auth/account-state";
import { MY_SERVICES_PATH } from "@/lib/services/catalogue";
import { toast } from "sonner";
import { useOpenSettings } from "./settings-context";
import { useShellMemory } from "./shell-memory";

type Menu = "activity" | "user";

export function ShellTopbar({ onFeedback }: { onFeedback: (opener: HTMLElement | null) => void }) {
  const { account } = useAccount();
  const memory = useShellMemory();
  const [open, setOpen] = useState<Menu | null>(null);
  const change = (menu: Menu) => (next: boolean) =>
    setOpen((current) => (next ? menu : current === menu ? null : current));

  return (
    <header
      aria-label="OpenBids app header"
      className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-card pr-2 pl-4 md:gap-3 md:px-4"
    >
      {/* Phones navigate with the bottom tab bar, so the sidebar and its button are desktop only. */}
      <Tooltip>
        <TooltipTrigger asChild>
          <SidebarTrigger className="hidden md:inline-flex md:size-9" />
        </TooltipTrigger>
        <TooltipContent className="flex items-center gap-2">
          Toggle sidebar <Shortcut letter="B" />
        </TooltipContent>
      </Tooltip>
      <BrandLogo className="md:hidden" />
      <Suspense fallback={<div className="min-w-0 flex-1" />}>
        <TenderSearch />
      </Suspense>
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {account.status === "signed-in" ? (
          <>
            <ActivityMenu
              open={open === "activity"}
              onOpenChange={change("activity")}
            />
            <Separator
              orientation="vertical"
              className="mx-1.5 hidden data-vertical:h-4 data-vertical:self-center md:block"
            />
            <UserMenu open={open === "user"} onOpenChange={change("user")} onFeedback={onFeedback} />
          </>
        ) : memory ? (
          // After a full page load, the last shell in this browser stands in until the account loads.
          <div aria-busy="true" className="flex items-center gap-1">
            <Button variant="ghost" size="icon" disabled aria-label="Notifications" className="rounded-full disabled:opacity-100">
              <IconBell aria-hidden="true" />
            </Button>
            <Separator
              orientation="vertical"
              className="mx-1.5 hidden data-vertical:h-4 data-vertical:self-center md:block"
            />
            <Button
              variant="ghost"
              disabled
              aria-label="Account menu"
              className="gap-2 rounded-full px-1 disabled:opacity-100 md:rounded-md md:pr-2 md:pl-1"
            >
              <UserAvatar name={memory.name} src={memory.avatar} className="size-7" fallbackClassName="bg-primary/10 text-xs text-primary" />
              <span className="hidden max-w-40 truncate text-sm font-medium md:inline">
                {memory.name}
              </span>
              <IconChevronDown className="hidden text-muted-foreground md:block" />
            </Button>
          </div>
        ) : (
          <div
            role="status"
            aria-label="Loading account"
            className="flex items-center gap-3 pr-1"
          >
            <Skeleton className="size-7 rounded-full" />
            <Skeleton className="hidden h-3.5 w-24 md:block" />
          </div>
        )}
      </div>
    </header>
  );
}

/** Tender search from anywhere; Discover has its own search, so it steps aside there. */
function TenderSearch() {
  const pathname = usePathname();
  const params = useSearchParams();
  const input = useRef<HTMLInputElement>(null);
  // Phones show a search button; tapping it opens the field across the header.
  // Kept per page, so moving to another page closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const expanded = openOn === pathname;
  const setExpanded = (next: boolean) => setOpenOn(next ? pathname : null);
  const onDiscover = pathname === "/" || pathname === "/tenders";

  useEffect(() => {
    if (expanded) input.current?.focus();
  }, [expanded]);

  useEffect(() => {
    const focus = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey))
        return;
      if (!input.current) return;
      event.preventDefault();
      input.current.focus();
      input.current.select();
    };
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, []);

  if (onDiscover) return <div className="min-w-0 flex-1" />;

  return (
    <>
      <Separator
        orientation="vertical"
        className="hidden data-vertical:h-4 data-vertical:self-center md:block"
      />
      <div className="min-w-0 flex-1 md:hidden" />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Search tenders"
        aria-expanded={expanded}
        className="rounded-full md:hidden"
        onClick={() => setExpanded(true)}
      >
        <IconSearch aria-hidden="true" />
      </Button>
      <Form
        action="/"
        role="search"
        aria-label="Search tenders"
        onSubmit={() => setExpanded(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setExpanded(false);
        }}
        className={cn(
          "min-w-0 flex-1 md:flex md:max-w-md",
          expanded
            ? "absolute inset-0 z-10 flex items-center gap-2 bg-card px-2"
            : "hidden"
        )}
      >
        <InputGroup className="bg-card dark:bg-input/30">
          <InputGroupAddon>
            <IconSearch />
          </InputGroupAddon>
          <InputGroupInput
            key={params.get("q") ?? ""}
            ref={input}
            name="q"
            type="search"
            aria-label="Search tenders"
            placeholder="Search tenders"
            maxLength={100}
            autoComplete="off"
            enterKeyHint="search"
            className="text-sm"
          />
          <InputGroupAddon align="inline-end" className="hidden md:flex">
            <Shortcut letter="K" />
          </InputGroupAddon>
        </InputGroup>
        <Button
          type="button"
          variant="ghost"
          className="shrink-0 md:hidden"
          onClick={() => setExpanded(false)}
        >
          Cancel
        </Button>
      </Form>
    </>
  );
}


function UserMenu({
  open,
  onOpenChange,
  onFeedback,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onFeedback: (opener: HTMLElement | null) => void;
}) {
  const { account } = useAccount();
  const openSettings = useOpenSettings();
  const serviceUpdates = useServiceUpdates();
  const trigger = useRef<HTMLButtonElement>(null);
  const { signOut, pending, error, captureNext } = useCustomerSignOut();
  // Phones have no sidebar, so its workspace switcher moves into this menu there.
  const workspaceSwitch = useWorkspaceSwitch((id) => {
    const next =
      account.status === "signed-in"
        ? account.workspaces.find((entry) => entry.id === id)
        : null;
    if (next) toast.success(`Switched to ${workspaceLabel(next.name)}`);
  });
  // The menu closes on select, so a failed switch is reported in a toast.
  const switchError = workspaceSwitch.error;
  useEffect(() => {
    if (switchError) toast.error(switchError);
  }, [switchError]);
  if (account.status !== "signed-in") return null;
  const name = account.profile.displayName?.trim() || account.user.email;
  const quotes = Boolean(account.workspace.quotesEnabled);
  const item = "min-h-10 gap-2.5 px-2.5 md:min-h-8";

  return (
    <DropdownMenu
      modal={false}
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (next) captureNext();
      }}
    >
      <DropdownMenuTrigger asChild>
        <Button
          ref={trigger}
          variant="ghost"
          aria-label="Account menu"
          className="gap-2 rounded-full px-1 data-[state=open]:bg-muted md:rounded-md md:pr-2 md:pl-1"
        >
          <UserAvatar name={name} src={account.profile.avatarUrl} className="size-7" fallbackClassName="bg-primary/10 text-xs text-primary" />
          <span className="hidden max-w-40 truncate text-sm font-medium md:inline">
            {name}
          </span>
          <IconChevronDown className="hidden text-muted-foreground md:block" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        aria-labelledby={undefined}
        aria-label="Account"
        align="end"
        sideOffset={8}
        collisionPadding={16}
        className="w-64 max-w-[calc(100vw-2rem)]"
      >
        <DropdownMenuLabel className="flex items-center gap-2.5 px-2.5 py-2 font-normal">
          <UserAvatar name={name} src={account.profile.avatarUrl} className="size-8" fallbackClassName="bg-primary/10 text-xs text-primary" />
          <span className="grid min-w-0">
            <span className="truncate text-sm font-medium text-foreground">
              {account.profile.displayName?.trim() || "Your account"}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {account.user.email}
            </span>
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {account.workspaces.length > 1 ? (
          <div className="md:hidden">
            <DropdownMenuLabel className="px-2.5 text-xs font-normal text-muted-foreground">
              Workspaces
            </DropdownMenuLabel>
            <DropdownMenuGroup>
              {account.workspaces.map((entry) => {
                const current = entry.id === account.workspace.id;
                return (
                  <DropdownMenuItem
                    key={entry.id}
                    className={item}
                    disabled={workspaceSwitch.pending}
                    onSelect={() => workspaceSwitch.switchTo(entry.id)}
                  >
                    <span className="grid min-w-0 flex-1">
                      <span className="truncate">{workspaceLabel(entry.name)}</span>
                      <span className="text-xs text-muted-foreground">
                        {entry.role === "owner" ? "Owner" : "Member"}
                      </span>
                    </span>
                    {current ? (
                      <IconCheck aria-label="Current workspace" className="text-foreground" />
                    ) : null}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </div>
        ) : null}
        <DropdownMenuGroup>
          <DropdownMenuItem
            className={item}
            onSelect={() => openSettings("profile", trigger.current)}
          >
            <IconUserCircle />
            Account settings
          </DropdownMenuItem>
          <DropdownMenuItem
            className={item}
            onSelect={() => openSettings("team", trigger.current)}
          >
            <IconUsers />
            Manage team
          </DropdownMenuItem>
          {quotes ? (
            <DropdownMenuItem
              className={item}
              onSelect={() => openSettings("quotes", trigger.current)}
            >
              <IconFileInvoice />
              Quote settings
            </DropdownMenuItem>
          ) : null}
          {/* On larger screens these three are in the sidebar. */}
          <DropdownMenuItem asChild className={cn(item, "md:hidden")}>
            <Link href={MY_SERVICES_PATH}>
              <IconBuildingStore />
              Services
              {serviceUpdates > 0 ? (
                <>
                  <span className="sr-only">, {serviceUpdates} new</span>
                  <span
                    aria-hidden="true"
                    className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-medium text-primary-foreground tabular-nums"
                  >
                    {serviceUpdates > 9 ? "9+" : serviceUpdates}
                  </span>
                </>
              ) : null}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild className={cn(item, "md:hidden")}>
            <Link href="/guides">
              <IconBook2 />
              Guides
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            className={cn(item, "md:hidden")}
            onSelect={() => onFeedback(trigger.current)}
          >
            <IconMessageHeart />
            Give us feedback
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {error ? (
          <p role="alert" className="px-2.5 py-1.5 text-xs text-destructive">
            {error}
          </p>
        ) : null}
        <DropdownMenuItem
          className={item}
          disabled={pending}
          onSelect={(event) => {
            event.preventDefault();
            signOut();
          }}
        >
          <IconLogout />
          {pending ? "Signing out…" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
