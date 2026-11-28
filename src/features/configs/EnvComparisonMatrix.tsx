"use client";

import React, { useState } from "react";
import { configApi } from "@/infrastructure/api/phase2";
import { Environment, EnvironmentComparisonResult, formatErrorMessage } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { ArrowLeftRight } from "lucide-react";

export function EnvComparisonMatrix({
  projectId,
  serviceId,
  environments,
}: {
  projectId: string;
  serviceId: string;
  environments: Environment[];
}) {
  const [baseEnvId, setBaseEnvId] = useState(environments[0]?.id || "");
  const [compareEnvId, setCompareEnvId] = useState(
    environments[environments.length - 1]?.id || environments[0]?.id || ""
  );
  const [result, setResult] = useState<EnvironmentComparisonResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runCompare = async () => {
    if (!serviceId || !baseEnvId || !compareEnvId) return;
    setError(null);
    setLoading(true);
    try {
      const data = await configApi.compareEnvironments(projectId, serviceId, baseEnvId, compareEnvId);
      setResult(data);
    } catch (err) {
      setError(formatErrorMessage(err, "Failed to compare environments"));
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60">
        <Select value={baseEnvId} onChange={(e) => setBaseEnvId(e.target.value)} className="w-48">
          {environments.map((env) => (
            <option key={env.id} value={env.id}>
              Base: {env.name} ({env.slug})
            </option>
          ))}
        </Select>
        <ArrowLeftRight className="w-4 h-4 text-zinc-400" />
        <Select
          value={compareEnvId}
          onChange={(e) => setCompareEnvId(e.target.value)}
          className="w-48"
        >
          {environments.map((env) => (
            <option key={env.id} value={env.id}>
              Compare: {env.name} ({env.slug})
            </option>
          ))}
        </Select>
        <Button
          type="button"
          size="sm"
          disabled={loading || !serviceId}
          onClick={() => void runCompare()}
        >
          {loading ? "Comparing..." : "Compare Stages"}
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {result && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="warning" className="font-mono">
              {result.value_diffs?.length || 0} Value Drift(s)
            </Badge>
            <Badge variant="destructive" className="font-mono">
              {result.missing_in_target?.length || 0} Missing in {result.target_env_slug}
            </Badge>
            <Badge variant="info" className="font-mono">
              {result.missing_in_source?.length || 0} Only in {result.target_env_slug}
            </Badge>
            <Badge variant="success" className="font-mono">
              {result.matching_keys?.length || 0} Matching
            </Badge>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Key</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="font-mono">{result.source_env_slug}</TableHead>
                <TableHead className="font-mono">{result.target_env_slug}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(result.value_diffs || []).map((diff) => (
                <TableRow key={`diff-${diff.config_key}`}>
                  <TableCell className="font-mono font-semibold">{diff.config_key}</TableCell>
                  <TableCell>
                    <Badge variant="warning">MODIFIED</Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{diff.source_value}</TableCell>
                  <TableCell className="font-mono text-xs">{diff.target_value}</TableCell>
                </TableRow>
              ))}
              {(result.missing_in_target || []).map((entry) => (
                <TableRow key={`mt-${entry.config_key}`}>
                  <TableCell className="font-mono font-semibold">{entry.config_key}</TableCell>
                  <TableCell>
                    <Badge variant="destructive">MISSING TARGET</Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{entry.config_value}</TableCell>
                  <TableCell className="font-mono text-xs text-zinc-400">—</TableCell>
                </TableRow>
              ))}
              {(result.missing_in_source || []).map((entry) => (
                <TableRow key={`ms-${entry.config_key}`}>
                  <TableCell className="font-mono font-semibold">{entry.config_key}</TableCell>
                  <TableCell>
                    <Badge variant="info">TARGET ONLY</Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-zinc-400">—</TableCell>
                  <TableCell className="font-mono text-xs">{entry.config_value}</TableCell>
                </TableRow>
              ))}
              {(result.matching_keys || []).map((key) => (
                <TableRow key={`match-${key}`}>
                  <TableCell className="font-mono font-semibold">{key}</TableCell>
                  <TableCell>
                    <Badge variant="success">SYNCED</Badge>
                  </TableCell>
                  <TableCell className="text-xs text-zinc-500" colSpan={2}>
                    Identical across stages
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
