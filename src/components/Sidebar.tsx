"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import {
  LayoutDashboard,
  Users,
  UserCheck,
  Layers,
  Cpu,
  Database,
  Network,
  ShieldCheck,
  FileText,
  KeyRound,
  SlidersHorizontal,
  GitPullRequest,
  Clock,
  Bell,
  PlugZap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip } from "@/components/ui/tooltip";

export function Sidebar() {
  const pathname = usePathname();
  const { currentProject } = useAuth();
  const projId = currentProject?.id;
  const buildVersion = (process.env.NEXT_PUBLIC_APP_VERSION || "1.0.0").replace(/^v/, "");
  const [appVersion, setAppVersion] = useState(buildVersion);
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function syncPlatformHealth() {
      try {
        const res = await fetch("/api/health", { cache: "no-store" });
        const payload = (await res.json()) as { status?: string; version?: string };
        if (cancelled) return;

        setIsOnline(res.ok && payload.status === "ok");
        const liveVersion = payload.version?.trim().replace(/^v/, "");
        if (liveVersion && liveVersion !== "dev") {
          setAppVersion(liveVersion);
        }
      } catch {
        if (!cancelled) {
          setIsOnline(false);
        }
      }
    }

    syncPlatformHealth();
    return () => {
      cancelled = true;
    };
  }, []);

  const globalLinks = [
    {
      label: "Dashboard",
      href: "/dashboard",
      icon: LayoutDashboard,
      description: "Overview of projects, services, approvals, and recent audit events.",
    },
    {
      label: "Teams",
      href: "/teams",
      icon: Users,
      description: "Organize engineering teams, leads, and service ownership.",
    },
    {
      label: "User Directory",
      href: "/users",
      icon: UserCheck,
      description: "Invite platform users and manage active or disabled accounts.",
    },
  ];

  const projectLinks = projId
    ? [
        {
          label: "Environments",
          href: `/projects/${projId}/environments`,
          icon: Layers,
          description: "Configure DEV, QA, UAT, and PROD tiers and approval thresholds.",
        },
        {
          label: "Microservices",
          href: `/projects/${projId}/services`,
          icon: Cpu,
          description: "Register microservices and view single-pane service context.",
        },
        {
          label: "Infrastructure",
          href: `/projects/${projId}/resources`,
          icon: Database,
          description: "Manage databases, caches, queues, and linked secret references.",
        },
        {
          label: "Topology Graph",
          href: `/projects/${projId}/graph`,
          icon: Network,
          description: "Inspect service-to-resource and service-to-service dependencies.",
        },
        {
          label: "Configs & Diff",
          href: `/projects/${projId}/configs`,
          icon: SlidersHorizontal,
          description: "Compare configs across environments and inspect version diffs.",
        },
        {
          label: "Change Requests",
          href: `/projects/${projId}/changes`,
          icon: GitPullRequest,
          description: "Review blast-radius impact, approve, apply, or roll back changes.",
        },
        {
          label: "Access Control",
          href: `/projects/${projId}/access`,
          icon: ShieldCheck,
          description: "Grant scoped RBAC bindings and inspect effective access.",
        },
        {
          label: "Temp Access",
          href: `/projects/${projId}/access/requests`,
          icon: Clock,
          description: "Request, approve, or revoke time-boxed elevated access leases.",
        },
      ]
    : [];

  const platformLinks = [
    {
      label: "Notifications",
      href: "/notifications",
      icon: Bell,
      description: "Read blast-radius alerts and configure webhook or email rules.",
    },
    {
      label: "Audit Logs",
      href: "/audit",
      icon: FileText,
      description: "Inspect the tamper-evident trail and verify SHA-256 hash integrity.",
    },
    {
      label: "API Tokens",
      href: "/settings/tokens",
      icon: KeyRound,
      description: "Create or revoke personal access tokens for CLI and automation.",
    },
    {
      label: "Integrations",
      href: "/settings/integrations",
      icon: PlugZap,
      description: "Inspect OpenBao secret engine connectivity, SMTP health, and active SQL leases.",
    },
  ];

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname.startsWith(href);
  };

  return (
    <aside className="w-64 bg-[#18181b] text-zinc-300 border-r border-zinc-800 min-h-[calc(100vh-4rem)] p-4 flex flex-col justify-between shrink-0">
      <div className="space-y-6" data-tour="sidebar-nav">
        <div>
          <span className="block px-3 text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-2 font-mono">
            Organization
          </span>
          <nav className="space-y-1">
            {globalLinks.map((link) => {
              const Icon = link.icon;
              const active = isActive(link.href);
              return (
                <Tooltip key={link.href} side="right" block content={link.description}>
                  <Link
                    href={link.href}
                    className={cn(
                      "flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all w-full",
                      active
                        ? "bg-white/10 text-white font-semibold"
                        : "text-zinc-400 hover:text-white hover:bg-white/5"
                    )}
                  >
                    <Icon className={cn("w-4 h-4", active ? "text-white" : "text-zinc-500")} />
                    <span>{link.label}</span>
                  </Link>
                </Tooltip>
              );
            })}
          </nav>
        </div>

        <div>
          <span className="block px-3 text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-2 font-mono">
            Project Catalog
          </span>
          {projId ? (
            <nav className="space-y-1">
              {projectLinks.map((link) => {
                const Icon = link.icon;
                const active = isActive(link.href);
                return (
                  <Tooltip key={link.href} side="right" block content={link.description}>
                    <Link
                      href={link.href}
                      className={cn(
                        "flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all w-full",
                        active
                          ? "bg-white/10 text-white font-semibold"
                          : "text-zinc-400 hover:text-white hover:bg-white/5"
                      )}
                    >
                      <Icon className={cn("w-4 h-4", active ? "text-white" : "text-zinc-500")} />
                      <span>{link.label}</span>
                    </Link>
                  </Tooltip>
                );
              })}
            </nav>
          ) : (
            <div className="px-3 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-500 leading-relaxed font-sans">
              Select or create a project to manage microservices and resources.
            </div>
          )}
        </div>

        <div>
          <span className="block px-3 text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-2 font-mono">
            Governance & Security
          </span>
          <nav className="space-y-1">
            {platformLinks.map((link) => {
              const Icon = link.icon;
              const active = isActive(link.href);
              return (
                <Tooltip key={link.href} side="right" block content={link.description}>
                  <Link
                    href={link.href}
                    className={cn(
                      "flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all w-full",
                      active
                        ? "bg-white/10 text-white font-semibold"
                        : "text-zinc-400 hover:text-white hover:bg-white/5"
                    )}
                  >
                    <Icon className={cn("w-4 h-4", active ? "text-white" : "text-zinc-500")} />
                    <span>{link.label}</span>
                  </Link>
                </Tooltip>
              );
            })}
          </nav>
        </div>
      </div>

      <Tooltip side="top" block content="Live control-plane version synced from API /health.">
        <div className="pt-4 border-t border-zinc-800 px-2 text-[10px] text-zinc-300 flex items-center justify-between font-mono w-full">
          <span>iconfigly v{appVersion}</span>
          <span className="flex items-center gap-1.5">
            <span
              className={cn(
                "inline-block w-1.5 h-1.5 rounded-full",
                isOnline ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
              )}
            />
            <span className={cn("text-[10px]", isOnline ? "text-emerald-400" : "text-amber-400")}>
              {isOnline ? "online" : "offline"}
            </span>
          </span>
        </div>
      </Tooltip>
    </aside>
  );
}
