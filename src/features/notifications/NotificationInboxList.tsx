"use client";

import React from "react";
import Link from "next/link";
import { InAppNotification } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Check, ExternalLink, Info, ShieldAlert } from "lucide-react";

export function NotificationInboxList({
  items,
  loading,
  onMarkRead,
}: {
  items: InAppNotification[];
  loading: boolean;
  onMarkRead: (id: string) => void;
}) {
  if (loading) {
    return <div className="p-12 text-center text-xs text-zinc-500">Loading inbox...</div>;
  }

  if (items.length === 0) {
    return (
      <div className="p-12 text-center text-xs text-zinc-500">
        No notifications in your inbox yet.
      </div>
    );
  }

  return (
    <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
      {items.map((n) => {
        const isUnread = !n.read_at;
        return (
          <div
            key={n.id}
            className={`p-5 flex items-start justify-between gap-4 transition-colors ${
              isUnread ? "bg-zinc-50/80 dark:bg-zinc-900/80" : "bg-white dark:bg-zinc-950"
            }`}
          >
            <div className="flex items-start gap-3 min-w-0">
              {n.severity === "CRITICAL" ? (
                <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              ) : n.severity === "WARNING" ? (
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              ) : (
                <Info className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-zinc-900 dark:text-white">
                    {n.title}
                  </span>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {n.event_type}
                  </Badge>
                  {isUnread && (
                    <Badge variant="destructive" className="text-[10px]">
                      UNREAD
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">{n.message}</p>
                <div className="flex items-center gap-4 pt-1 text-[11px]">
                  <span className="font-mono text-zinc-400">
                    {new Date(n.created_at).toLocaleString()}
                  </span>
                  {n.link_url && (
                    <Link
                      href={n.link_url}
                      className="font-semibold text-zinc-900 dark:text-white hover:underline inline-flex items-center gap-1"
                    >
                      <span>View Details</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              </div>
            </div>

            {isUnread && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onMarkRead(n.id)}
                className="gap-1 shrink-0"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Mark Read</span>
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}
