"use client";

import React, { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Clock } from "lucide-react";

function formatRemaining(expiresAt: string, nowMs: number): { label: string; expired: boolean } {
  const targetMs = new Date(expiresAt).getTime();
  const diffSec = Math.floor((targetMs - nowMs) / 1000);
  if (Number.isNaN(diffSec) || diffSec <= 0) {
    return { label: "Expired", expired: true };
  }
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    label: `Expires in ${pad(h)}h ${pad(m)}m ${pad(s)}s`,
    expired: false,
  };
}

export function LeaseCountdownBadge({ expiresAt }: { expiresAt?: string | null }) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!expiresAt) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [expiresAt]);

  if (!expiresAt) {
    return (
      <Badge variant="outline" className="font-mono text-[10px]">
        Permanent
      </Badge>
    );
  }

  const { label, expired } = formatRemaining(expiresAt, nowMs);

  return (
    <Badge variant={expired ? "destructive" : "warning"} className="font-mono text-[10px] gap-1">
      <Clock className="w-2.5 h-2.5" />
      <span>{label}</span>
    </Badge>
  );
}
