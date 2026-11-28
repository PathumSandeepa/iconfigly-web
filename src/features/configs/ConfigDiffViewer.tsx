"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { changeApi, configApi } from "@/infrastructure/api/phase2";
import { ConfigItem, ConfigVersion, formatErrorMessage } from "@/lib/types";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { RotateCcw } from "lucide-react";

export function ConfigDiffViewer({
  open,
  onOpenChange,
  projectId,
  item,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  item: ConfigItem | null;
}) {
  const router = useRouter();
  const [versions, setVersions] = useState<ConfigVersion[]>([]);
  const [loading, setLoading] = useState(false);
  const [baseVer, setBaseVer] = useState<number>(1);
  const [targetVer, setTargetVer] = useState<number>(1);
  const [rollingBack, setRollingBack] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !item) return;
    let mounted = true;
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const list = await configApi.versions(projectId, item.id);
        const sorted = (Array.isArray(list) ? list : []).sort(
          (a, b) => b.version_number - a.version_number
        );
        if (!mounted) return;
        setVersions(sorted);
        if (sorted.length >= 2) {
          setTargetVer(sorted[0].version_number);
          setBaseVer(sorted[1].version_number);
        } else if (sorted.length === 1) {
          setTargetVer(sorted[0].version_number);
          setBaseVer(sorted[0].version_number);
        }
      } catch (err) {
        if (mounted) setError(formatErrorMessage(err, "Failed to load version history"));
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [open, item, projectId]);

  const baseObj = versions.find((v) => v.version_number === baseVer);
  const targetObj = versions.find((v) => v.version_number === targetVer);

  const handleRollbackToBase = async () => {
    if (!item || !baseObj) return;
    setError(null);
    setRollingBack(true);
    try {
      const cr = await changeApi.create(projectId, {
        environment_id: item.environment_id,
        target_type: "SERVICE_CONFIG",
        target_id: item.service_id,
        title: `Rollback ${item.config_key} to v${baseObj.version_number}`,
        reason: `Restore ${item.config_key} from historical version v${baseObj.version_number}`,
        proposed_changes: {
          config_mutations: [
            {
              config_key: item.config_key,
              value_type: item.value_type,
              config_value: baseObj.config_value,
            },
          ],
        },
      });
      onOpenChange(false);
      router.push(`/projects/${projectId}/changes/${cr.id}`);
    } catch (err) {
      setError(formatErrorMessage(err, "Failed to initiate rollback change request"));
    } finally {
      setRollingBack(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={item ? `Version Diff: ${item.config_key}` : "Version Diff"}
      description="Inspect immutable config versions and initiate a governed rollback to any prior snapshot."
      className="max-w-2xl"
    >
      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="py-10 text-center text-xs text-zinc-500">Loading immutable versions...</div>
      ) : versions.length === 0 ? (
        <div className="py-10 text-center text-xs text-zinc-500">No historical snapshots recorded.</div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-zinc-500 font-mono">Base Version</span>
              <Select
                value={String(baseVer)}
                onChange={(e) => setBaseVer(Number(e.target.value))}
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.version_number}>
                    v{v.version_number} ({new Date(v.created_at).toLocaleDateString()})
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-zinc-500 font-mono">Compare Version</span>
              <Select
                value={String(targetVer)}
                onChange={(e) => setTargetVer(Number(e.target.value))}
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.version_number}>
                    v{v.version_number} ({new Date(v.created_at).toLocaleDateString()})
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-3 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono text-rose-700 dark:text-rose-300">
                <span>- v{baseObj?.version_number}</span>
                {baseObj?.rollback_from_version && (
                  <Badge variant="outline" className="text-[9px]">
                    restored from v{baseObj.rollback_from_version}
                  </Badge>
                )}
              </div>
              <pre className="text-xs font-mono text-zinc-900 dark:text-zinc-100 whitespace-pre-wrap break-all">
                {baseObj?.config_value ?? ""}
              </pre>
            </div>

            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono text-emerald-700 dark:text-emerald-300">
                <span>+ v{targetObj?.version_number}</span>
                {targetObj?.rollback_from_version && (
                  <Badge variant="outline" className="text-[9px]">
                    restored from v{targetObj.rollback_from_version}
                  </Badge>
                )}
              </div>
              <pre className="text-xs font-mono text-zinc-900 dark:text-zinc-100 whitespace-pre-wrap break-all">
                {targetObj?.config_value ?? ""}
              </pre>
            </div>
          </div>

          <div className="max-h-44 overflow-y-auto border border-zinc-200 dark:border-zinc-800 rounded-xl divide-y divide-zinc-100 dark:divide-zinc-800">
            {versions.map((v) => (
              <div key={v.id} className="px-3 py-2 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Badge variant="secondary" className="font-mono text-[10px]">
                    v{v.version_number}
                  </Badge>
                  <span className="font-mono text-zinc-800 dark:text-zinc-200 truncate">
                    {v.config_value}
                  </span>
                </div>
                <span className="text-[11px] text-zinc-500 truncate ml-2">{v.reason || "—"}</span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-zinc-100 dark:border-zinc-800">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Close
            </Button>
            {baseObj && item && baseObj.version_number !== item.current_version_number && (
              <Button
                type="button"
                size="sm"
                disabled={rollingBack}
                onClick={() => void handleRollbackToBase()}
                className="gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>
                  {rollingBack ? "Submitting..." : `Rollback to v${baseObj.version_number}`}
                </span>
              </Button>
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}
