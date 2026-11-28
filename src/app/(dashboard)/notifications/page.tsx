"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { notificationApi } from "@/infrastructure/api/phase2";
import { InAppNotification } from "@/lib/types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { NotificationInboxList } from "@/features/notifications/NotificationInboxList";
import { Bell, CheckCheck, Settings2 } from "lucide-react";

export default function NotificationsPage() {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [items, setItems] = useState<InAppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadInbox = useCallback(async () => {
    setLoading(true);
    try {
      const res = await notificationApi.listInbox(unreadOnly);
      setItems(Array.isArray(res?.items) ? res.items : []);
      setUnreadCount(typeof res?.unread_count === "number" ? res.unread_count : 0);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [unreadOnly]);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      try {
        const res = await notificationApi.listInbox(unreadOnly);
        if (!mounted) return;
        setItems(Array.isArray(res?.items) ? res.items : []);
        setUnreadCount(typeof res?.unread_count === "number" ? res.unread_count : 0);
      } catch {
        if (mounted) setItems([]);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [unreadOnly]);

  const handleMarkRead = async (id: string) => {
    await notificationApi.markRead(id);
    await loadInbox();
  };

  const handleMarkAllRead = async () => {
    await notificationApi.markAllRead();
    await loadInbox();
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white flex items-center gap-2.5">
            <Bell className="w-6 h-6 text-zinc-700 dark:text-zinc-300" />
            <span>Notification Center</span>
            {unreadCount > 0 && <Badge variant="destructive">{unreadCount} unread</Badge>}
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Blast-radius impact alerts, change approvals, and temporary lease events.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleMarkAllRead()}
              className="gap-1.5"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark All Read</span>
            </Button>
          )}
          <Link href="/notifications/rules">
            <Button variant="secondary" size="sm" className="gap-1.5">
              <Settings2 className="w-3.5 h-3.5" />
              <span>Routing Rules</span>
            </Button>
          </Link>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setUnreadOnly(false)}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
            !unreadOnly
              ? "bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-900 dark:border-white"
              : "bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800"
          }`}
        >
          All Alerts
        </button>
        <button
          type="button"
          onClick={() => setUnreadOnly(true)}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
            unreadOnly
              ? "bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-900 dark:border-white"
              : "bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800"
          }`}
        >
          Unread Only
        </button>
      </div>

      <Card className="rounded-3xl overflow-hidden">
        <CardContent className="p-0">
          <NotificationInboxList
            items={items}
            loading={loading}
            onMarkRead={(id) => void handleMarkRead(id)}
          />
        </CardContent>
      </Card>
    </div>
  );
}
