"use client";

import React, { useState } from "react";
import { ResolvedSecretDTO } from "@/lib/types";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Eye, EyeOff, ShieldAlert } from "lucide-react";

export function ResolveSecretModal({
  open,
  onOpenChange,
  resolved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resolved: ResolvedSecretDTO | null;
}) {
  const [revealed, setRevealed] = useState(false);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setRevealed(false);
        onOpenChange(next);
      }}
      title={resolved ? `Ephemeral Secret: ${resolved.ref_key}` : "Resolved Secret"}
      description="Resolved dynamically via SecretProvider. This access has been recorded in the audit ledger."
    >
      {resolved && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs">
            <Badge variant="outline" className="font-mono">
              {resolved.provider_type}
            </Badge>
            <Badge variant="secondary" className="font-mono">
              v{resolved.version}
            </Badge>
            <Badge variant="warning" className="font-mono">
              Lease TTL {resolved.lease_ttl_seconds}s
            </Badge>
          </div>

          <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 flex items-center justify-between gap-2">
            <code className="text-xs font-mono text-zinc-900 dark:text-white break-all">
              {revealed ? resolved.value : "••••••••••••••••••••••••••••"}
            </code>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setRevealed((prev) => !prev)}
              className="gap-1 shrink-0"
            >
              {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{revealed ? "Hide" : "Reveal"}</span>
            </Button>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-zinc-500">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="font-mono break-all">{resolved.secret_uri}</span>
          </div>
        </div>
      )}
    </Dialog>
  );
}
