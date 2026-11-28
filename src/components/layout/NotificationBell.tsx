"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { notificationApi } from "@/infrastructure/api/phase2";
import { InAppNotification } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { Bell, CheckCheck, ExternalLink, AlertTriangle, Info, ShieldAlert } from "lucide-react";

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<InAppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const loadInbox = useCallback(async () => {
    try {
      const res = await notificationApi.listInbox(true);
      setItems(Array.isArray(res?.items) ? res.items : []);
      setUnreadCount(typeof res?.unread_count === "number" ? res.unread_count : 0);
    } catch {
      // Keep quiet on transient poll failure
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const sync = async () => {
      try {
        const res = await notificationApi.listInbox(true);
        if (!mounted) return;
        setItems(Array.isArray(res?.items) ? res.items : []);
        setUnreadCount(typeof res?.unread_count === "number" ? res.unread_count : 0);
      } catch {
        // Keep quiet on transient poll failure
      }
    };
    void sync();
    const timer = window.setInterval(() => {
      void sync();
    }, 15000);
    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const handleMarkRead = async (id: string) => {
    try {
      await notificationApi.markRead(id);
      await loadInbox();
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    setLoading(true);
    try {
      await notificationApi.markAllRead();
      await loadInbox();
    } finally {
      setLoading(false);
    }
  };

  const severityIcon = (severity: InAppNotification["severity"]) => {
    if (severity === "CRITICAL") return <ShieldAlert className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />;
    if (severity === "WARNING") return <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />;
    return <Info className="w-3.5 h-3.5 text-sky-500 shrink-0 mt-0.5" />;
  };

  return (
    <div ref={containerRef} className="relative">
      <Tooltip
        content="View unread alerts for change approvals, secret rotations, and access leases."
        disabled={open}
      >
        <button
          type="button"
          aria-label="Notifications"
          onClick={() => {
            const next = !open;
            setOpen(next);
            if (next) void loadInbox();
          }}
          className="relative w-9 h-9 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
        >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span
            data-testid="notification-unread-badge"
            className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold font-mono flex items-center justify-center shadow-xs"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
        </button>
      </Tooltip>

      {open && (
        <div className="absolute right-0 mt-2 w-96 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-zinc-900 dark:text-white">
                Notifications
              </span>
              {unreadCount > 0 && (
                <Badge variant="destructive" className="text-[10px]">
                  {unreadCount} unread
                </Badge>
              )}
            </div>
            {unreadCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={loading}
                onClick={handleMarkAllRead}
                className="h-7 px-2 text-[11px] gap-1 text-zinc-600 dark:text-zinc-300"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </Button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800">
            {items.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                All caught up. No unread governance alerts.
              </div>
            ) : (
              items.slice(0, 8).map((item) => (
                <div
                  key={item.id}
                  className="px-4 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors flex items-start gap-2.5"
                >
                  {severityIcon(item.severity)}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-zinc-900 dark:text-white truncate">
                        {item.title}
                      </p>
                      <span className="text-[10px] text-zinc-400 font-mono shrink-0">
                        {new Date(item.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5 line-clamp-2">
                      {item.message}
                    </p>
                    <div className="flex items-center gap-3 mt-1.5">
                      {item.link_url && (
                        <Link
                          href={item.link_url}
                          onClick={() => {
                            setOpen(false);
                            void handleMarkRead(item.id);
                          }}
                          className="text-[10px] font-semibold text-zinc-900 dark:text-zinc-100 hover:underline inline-flex items-center gap-1"
                        >
                          <span>Inspect</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleMarkRead(item.id)}
                        className="text-[10px] text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 flex items-center justify-between text-[11px]">
            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="font-semibold text-zinc-900 dark:text-white hover:underline"
            >
              Open Full Inbox
            </Link>
            <Link
              href="/notifications/rules"
              onClick={() => setOpen(false)}
              className="text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
            >
              Manage Rules
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
