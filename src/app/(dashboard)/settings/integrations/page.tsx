"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { accessRequestApi, integrationsApi, secretRefApi } from "@/infrastructure/api/phase2";
import { IntegrationsStatus, SecretLease, formatErrorMessage } from "@/lib/types";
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
import { LeaseCountdownBadge } from "@/features/access/LeaseCountdownBadge";
import {
  KeyRound,
  Mail,
  RefreshCw,
  ShieldCheck,
  DatabaseZap,
  Ban,
} from "lucide-react";

export default function IntegrationsPage() {
  const { currentProject } = useAuth();
  const [status, setStatus] = useState<IntegrationsStatus | null>(null);
  const [leases, setLeases] = useState<SecretLease[]>([]);
  const [loading, setLoading] = useState(true);
  const [probing, setProbing] = useState<"openbao" | "smtp" | "all" | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadIntegrations = useCallback(
    async (probeTarget?: "openbao" | "smtp" | "all") => {
      setError(null);
      if (probeTarget) setProbing(probeTarget);
      try {
        const [statusRes, leasesRes] = await Promise.all([
          integrationsApi.getStatus(),
          currentProject
            ? secretRefApi.listLeases(currentProject.id).catch(() => [])
            : Promise.resolve([]),
        ]);
        setStatus(statusRes);
        setLeases(Array.isArray(leasesRes) ? leasesRes : []);
        if (probeTarget === "openbao") {
          setFeedback(
            statusRes.openbao.healthy
              ? "OpenBao connection verified: Unsealed & Healthy."
              : "OpenBao probe reported unreachable."
          );
        } else if (probeTarget === "smtp") {
          setFeedback(
            statusRes.smtp.healthy
              ? "SMTP server TCP connection verified."
              : "SMTP server probe reported unreachable."
          );
        }
      } catch (err) {
        setError(formatErrorMessage(err, "Failed to inspect control-plane integrations"));
      } finally {
        setLoading(false);
        setProbing(null);
      }
    },
    [currentProject]
  );

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const [statusRes, leasesRes] = await Promise.all([
          integrationsApi.getStatus(),
          currentProject
            ? secretRefApi.listLeases(currentProject.id).catch(() => [])
            : Promise.resolve([]),
        ]);
        if (cancelled) return;
        setStatus(statusRes);
        setLeases(Array.isArray(leasesRes) ? leasesRes : []);
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(formatErrorMessage(err, "Failed to inspect control-plane integrations"));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentProject]);

  const handleForceRevokeLease = async (lease: SecretLease) => {
    if (!currentProject || !lease.access_request_id) return;
    setError(null);
    setFeedback(null);
    setRevokingId(lease.id);
    try {
      await accessRequestApi.revoke(
        currentProject.id,
        lease.access_request_id,
        "Force revoked from Integrations secret lease monitor"
      );
      setFeedback(`Revoked OpenBao lease ${lease.ephemeral_username}.`);
      await loadIntegrations();
    } catch (err) {
      setError(formatErrorMessage(err, "Failed to revoke OpenBao lease"));
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-zinc-700 dark:text-zinc-300" />
            <span>External Integrations &amp; Secret Engine</span>
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Live connectivity diagnostics for OpenBao secret engines, SMTP notifications, and active ephemeral database leases.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={probing !== null}
          onClick={() => void loadIntegrations("all")}
          className="gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${probing ? "animate-spin" : ""}`} />
          <span>Refresh Telemetry</span>
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {feedback && (
        <Alert>
          <AlertDescription>{feedback}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="p-12 text-center text-xs text-zinc-500">
          Probing OpenBao and SMTP adapters...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="rounded-3xl">
              <CardHeader className="p-6 pb-4 flex flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle className="text-base font-bold flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
                    <span>OpenBao Secret Engine</span>
                  </CardTitle>
                  <CardDescription className="text-xs mt-1 font-mono">
                    {status?.openbao.address || "http://openbao:8200"}
                  </CardDescription>
                </div>
                <Badge
                  variant={status?.openbao.healthy ? "success" : "destructive"}
                  className="font-mono"
                >
                  {status?.openbao.healthy ? "Unsealed & Healthy" : "Unreachable"}
                </Badge>
              </CardHeader>

              <CardContent className="p-6 pt-0 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="font-mono text-[10px]">
                    Provider: {status?.openbao.provider || "OPENBAO"}
                  </Badge>
                  <Badge variant="secondary" className="font-mono text-[10px]">
                    secret/ · KV v2
                  </Badge>
                  <Badge variant="info" className="font-mono text-[10px]">
                    database/ · Dynamic SQL
                  </Badge>
                </div>

                <div className="flex items-center justify-end pt-2 border-t border-zinc-100 dark:border-zinc-800">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={probing !== null}
                    onClick={() => void loadIntegrations("openbao")}
                    className="gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{probing === "openbao" ? "Testing..." : "Test Connection"}</span>
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-3xl">
              <CardHeader className="p-6 pb-4 flex flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle className="text-base font-bold flex items-center gap-2">
                    <Mail className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
                    <span>SMTP Email Engine (Mailpit)</span>
                  </CardTitle>
                  <CardDescription className="text-xs mt-1 font-mono">
                    {status?.smtp.host}:{status?.smtp.port}
                  </CardDescription>
                </div>
                <Badge
                  variant={status?.smtp.healthy ? "success" : "destructive"}
                  className="font-mono"
                >
                  {status?.smtp.healthy ? "Connected" : "Unreachable"}
                </Badge>
              </CardHeader>

              <CardContent className="p-6 pt-0 space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Badge variant="outline" className="font-mono text-[10px]">
                    Sender: {status?.smtp.from || "noreply@iconfigly.local"}
                  </Badge>
                  <Badge variant="secondary" className="font-mono text-[10px]">
                    Outbox Severity Alerts: CRITICAL
                  </Badge>
                </div>

                <div className="flex items-center justify-end pt-2 border-t border-zinc-100 dark:border-zinc-800">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={probing !== null}
                    onClick={() => void loadIntegrations("smtp")}
                    className="gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{probing === "smtp" ? "Testing..." : "Test Connection"}</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="rounded-3xl overflow-hidden">
            <CardHeader className="p-6 pb-4">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <DatabaseZap className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
                <span>
                  Active Secret Leases Monitor ({leases.filter((l) => l.status === "ACTIVE").length} active)
                </span>
              </CardTitle>
              <CardDescription className="text-xs mt-1">
                {currentProject
                  ? `Showing dynamic OpenBao SQL leases in project ${currentProject.name}.`
                  : "Select a project in the navbar to inspect and force-revoke dynamic database leases."}
              </CardDescription>
            </CardHeader>

            <CardContent className="p-0">
              {!currentProject ? (
                <div className="p-10 text-center text-xs text-zinc-500">
                  Select a project to monitor active secret leases.
                </div>
              ) : leases.length === 0 ? (
                <div className="p-10 text-center text-xs text-zinc-500">
                  No dynamic OpenBao database leases issued in this project yet.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Ephemeral Username</TableHead>
                      <TableHead>OpenBao Lease ID</TableHead>
                      <TableHead>Status &amp; Expiry</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leases.map((lease) => (
                      <TableRow key={lease.id}>
                        <TableCell className="font-mono font-semibold text-xs text-zinc-900 dark:text-white">
                          {lease.ephemeral_username}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-zinc-500">
                          {lease.openbao_lease_id}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge
                              variant={
                                lease.status === "ACTIVE"
                                  ? "success"
                                  : lease.status === "REVOCATION_FAILED"
                                    ? "destructive"
                                    : "secondary"
                              }
                              className="font-mono text-[10px]"
                            >
                              {lease.status}
                            </Badge>
                            {lease.status === "ACTIVE" && (
                              <LeaseCountdownBadge expiresAt={lease.expires_at} />
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          {lease.status === "ACTIVE" && lease.access_request_id && (
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              disabled={revokingId === lease.id}
                              onClick={() => void handleForceRevokeLease(lease)}
                              className="gap-1"
                            >
                              <Ban className="w-3 h-3" />
                              <span>
                                {revokingId === lease.id
                                  ? "Revoking..."
                                  : "Force Revoke Lease"}
                              </span>
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
