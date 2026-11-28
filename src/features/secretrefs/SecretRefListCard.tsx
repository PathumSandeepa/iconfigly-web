"use client";

import React, { useState } from "react";
import Link from "next/link";
import { secretRefApi } from "@/infrastructure/api/phase2";
import { ResolvedSecretDTO, SecretRef, formatErrorMessage } from "@/lib/types";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import { ResolveSecretModal } from "./ResolveSecretModal";
import { KeyRound, Plus, RefreshCw, Eye } from "lucide-react";

export function SecretRefListCard({
  projectId,
  refs,
  onOpenRegister,
}: {
  projectId: string;
  refs: SecretRef[];
  onOpenRegister?: () => void;
}) {
  const [resolved, setResolved] = useState<ResolvedSecretDTO | null>(null);
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleResolve = async (refId: string) => {
    setError(null);
    setResolvingId(refId);
    try {
      const dto = await secretRefApi.resolve(projectId, refId);
      setResolved(dto);
      setShowResolveModal(true);
    } catch (err) {
      setError(formatErrorMessage(err, "Failed to resolve secret reference"));
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <>
      <Card className="rounded-3xl overflow-hidden">
        <CardHeader className="p-6 pb-4 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-bold text-zinc-900 dark:text-white flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
              <span>Secret References ({refs.length})</span>
            </CardTitle>
            <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              URI pointers resolved dynamically without storing plaintext credentials
            </CardDescription>
          </div>
          {onOpenRegister && (
            <Button type="button" variant="outline" size="sm" onClick={onOpenRegister} className="gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>Register Secret Ref</span>
            </Button>
          )}
        </CardHeader>

        <CardContent className="p-0">
          {error && (
            <div className="px-6 pb-4">
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            </div>
          )}

          {refs.length === 0 ? (
            <div className="p-10 text-center text-xs text-zinc-500">
              No secret references attached yet.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ref Key</TableHead>
                  <TableHead>Provider</TableHead>
                  <TableHead>Secret URI</TableHead>
                  <TableHead>Version Hint</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {refs.map((sr) => (
                  <TableRow key={sr.id}>
                    <TableCell className="font-mono font-semibold text-zinc-900 dark:text-white">
                      {sr.ref_key}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {sr.provider_type}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-zinc-500">{sr.secret_uri}</TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="font-mono text-[10px]">
                        v{sr.version_hint}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={resolvingId === sr.id}
                          onClick={() => void handleResolve(sr.id)}
                          className="gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{resolvingId === sr.id ? "Resolving..." : "Resolve"}</span>
                        </Button>
                        <Link
                          href={`/projects/${projectId}/changes/new?target_type=SECRET_ROTATION&secret_ref_id=${sr.id}&env_id=${sr.environment_id}`}
                          className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 dark:border-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Rotate Secret</span>
                        </Link>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ResolveSecretModal
        open={showResolveModal}
        onOpenChange={setShowResolveModal}
        resolved={resolved}
      />
    </>
  );
}
