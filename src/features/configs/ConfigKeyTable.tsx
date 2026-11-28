"use client";

import React from "react";
import { ConfigItem } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { History } from "lucide-react";

export function ConfigKeyTable({
  items,
  loading,
  onInspectHistory,
}: {
  items: ConfigItem[];
  loading: boolean;
  onInspectHistory: (item: ConfigItem) => void;
}) {
  if (loading) {
    return <div className="p-12 text-center text-xs text-zinc-500">Loading configuration keys...</div>;
  }

  if (items.length === 0) {
    return (
      <div className="p-12 text-center text-xs text-zinc-500">
        No active configuration keys in this service environment. Submit a SERVICE_CONFIG change request to add keys.
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Config Key</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Current Value</TableHead>
          <TableHead>Version</TableHead>
          <TableHead>Updated</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((item) => (
          <TableRow key={item.id}>
            <TableCell>
              <div className="font-mono font-semibold text-zinc-900 dark:text-white">
                {item.config_key}
              </div>
              {item.description && (
                <div className="text-[11px] text-zinc-500 mt-0.5">{item.description}</div>
              )}
            </TableCell>
            <TableCell>
              <Badge variant="outline" className="font-mono text-[10px]">
                {item.value_type}
              </Badge>
            </TableCell>
            <TableCell className="font-mono text-xs text-zinc-800 dark:text-zinc-200 max-w-xs truncate">
              {item.current_value}
            </TableCell>
            <TableCell>
              <Badge variant="secondary" className="font-mono text-[10px]">
                v{item.current_version_number}
              </Badge>
            </TableCell>
            <TableCell className="font-mono text-[11px] text-zinc-500">
              {new Date(item.updated_at).toLocaleString()}
            </TableCell>
            <TableCell className="text-right">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onInspectHistory(item)}
                className="gap-1.5"
              >
                <History className="w-3.5 h-3.5" />
                <span>History / Diff</span>
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
