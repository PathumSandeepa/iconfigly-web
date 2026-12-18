"use client";

import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Copy, Terminal, X } from "lucide-react";

type SnippetTab = "CLI" | "NODE" | "GO" | "JAVA";

function buildSnippet(
  tab: SnippetTab,
  apiUrl: string,
  projectSlug: string,
  serviceSlug: string,
  environmentSlug: string
): string {
  if (tab === "CLI") {
    return [
      `iconfigly login --url ${apiUrl} --token $ICONFIGLY_TOKEN`,
      "",
      `iconfigly service context ${serviceSlug} \\`,
      `  --project ${projectSlug} \\`,
      `  --env ${environmentSlug}`,
      "",
      `iconfigly run \\`,
      `  --project ${projectSlug} \\`,
      `  --service ${serviceSlug} \\`,
      `  --env ${environmentSlug} \\`,
      `  -- npm start`,
    ].join("\n");
  }

  if (tab === "NODE") {
    return [
      "npm install @iconfigly/sdk",
      "",
      'import { IconfiglyClient } from "@iconfigly/sdk";',
      "",
      "const client = new IconfiglyClient({",
      `  apiUrl: "${apiUrl}",`,
      "  token: process.env.ICONFIGLY_TOKEN!,",
      `  project: "${projectSlug}",`,
      `  service: "${serviceSlug}",`,
      `  environment: "${environmentSlug}",`,
      "});",
      "",
      "await client.load();",
      'const retryCount = client.getNumber("PAYMENT_RETRY_COUNT", 3);',
      'const dbPassword = client.getSecret("DB_PASSWORD");',
    ].join("\n");
  }

  if (tab === "GO") {
    return [
      "go get github.com/PathumSandeepa/iconfigly-sdk-go",
      "",
      'import iconfigly "github.com/PathumSandeepa/iconfigly-sdk-go"',
      "",
      "client, err := iconfigly.NewClient(ctx, iconfigly.Options{",
      `    APIURL:      "${apiUrl}",`,
      '    Token:       os.Getenv("ICONFIGLY_TOKEN"),',
      `    Project:     "${projectSlug}",`,
      `    Service:     "${serviceSlug}",`,
      `    Environment: "${environmentSlug}",`,
      "})",
      "if err != nil {",
      "    log.Fatal(err)",
      "}",
      "defer client.Close()",
      "",
      'retryCount := client.GetInt("PAYMENT_RETRY_COUNT", 3)',
    ].join("\n");
  }

  return [
    "<dependency>",
    "    <groupId>dev.iconfigly</groupId>",
    "    <artifactId>iconfigly-spring-boot-starter</artifactId>",
    "    <version>1.0.0</version>",
    "</dependency>",
    "",
    "iconfigly:",
    `  api-url: ${apiUrl}`,
    "  token: ${ICONFIGLY_TOKEN}",
    `  project: ${projectSlug}`,
    `  service: ${serviceSlug}`,
    `  environment: ${environmentSlug}`,
  ].join("\n");
}

export function SdkQuickStartDrawer({
  open,
  onOpenChange,
  projectSlug,
  serviceSlug,
  environmentSlug,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectSlug: string;
  serviceSlug: string;
  environmentSlug: string;
}) {
  const [activeTab, setActiveTab] = useState<SnippetTab>("CLI");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onOpenChange]);

  if (!open) {
    return null;
  }

  const apiUrl =
    typeof window !== "undefined" ? `${window.location.origin}` : "http://localhost:8080";
  const snippet = buildSnippet(activeTab, apiUrl, projectSlug, serviceSlug, environmentSlug);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/60 dark:bg-black/80 backdrop-blur-sm"
        onClick={() => onOpenChange(false)}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Connect CLI or SDK"
        className="relative z-50 w-full max-w-2xl h-full bg-white dark:bg-zinc-900 border-l border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col"
      >
        <div className="p-6 border-b border-zinc-200 dark:border-zinc-800 flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Terminal className="w-5 h-5 text-zinc-800 dark:text-zinc-200" />
              <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                Connect CLI / SDK
              </h2>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Pre-configured runtime integration snippets with automatic ETag caching and drift
              heartbeats.
            </p>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <Badge variant="outline" className="font-mono text-[10px]">
                project: {projectSlug}
              </Badge>
              <Badge variant="outline" className="font-mono text-[10px]">
                service: {serviceSlug}
              </Badge>
              <Badge variant="secondary" className="font-mono text-[10px]">
                env: {environmentSlug}
              </Badge>
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-8 w-8 p-0 rounded-lg"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div className="p-6 flex-1 overflow-y-auto space-y-5">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 w-fit">
            {(
              [
                { id: "CLI", label: "CLI" },
                { id: "NODE", label: "Node.js / TS" },
                { id: "GO", label: "Go" },
                { id: "JAVA", label: "Java / Spring Boot" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setCopied(false);
                  setActiveTab(tab.id);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === tab.id
                    ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 shadow-xs"
                    : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-950 text-zinc-100 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-zinc-800 flex items-center justify-between">
              <span className="text-[11px] font-mono text-zinc-400">
                {activeTab === "CLI"
                  ? "bash"
                  : activeTab === "NODE"
                    ? "typescript"
                    : activeTab === "GO"
                      ? "go"
                      : "pom.xml & application.yml"}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void handleCopy()}
                className="h-7 px-2.5 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800 gap-1.5"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </Button>
            </div>
            <pre className="p-4 text-xs font-mono leading-relaxed overflow-x-auto">{snippet}</pre>
          </div>

          <div className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-1.5 text-xs">
            <div className="font-semibold text-zinc-900 dark:text-white">
              Authentication & Least Privilege
            </div>
            <p className="text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Provision a Personal Access Token with{" "}
              <span className="font-mono text-zinc-800 dark:text-zinc-200">config.read</span>,{" "}
              <span className="font-mono text-zinc-800 dark:text-zinc-200">secretref.resolve</span>,
              and <span className="font-mono text-zinc-800 dark:text-zinc-200">telemetry.write</span>{" "}
              and export it as{" "}
              <span className="font-mono text-zinc-800 dark:text-zinc-200">ICONFIGLY_TOKEN</span>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
