"use client";

import React from "react";
import { ImpactReport } from "@/lib/types";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RiskBadge } from "./RiskBadge";
import { AlertTriangle, Cpu, GitBranch, Users } from "lucide-react";

export function BlastRadiusImpactCard({
  report,
  loading = false,
}: {
  report: ImpactReport | null;
  loading?: boolean;
}) {
  if (loading) {
    return (
      <Card className="rounded-3xl">
        <CardContent className="p-8 text-center text-xs text-zinc-500">
          Computing dependency graph blast radius...
        </CardContent>
      </Card>
    );
  }

  if (!report) {
    return (
      <Card className="rounded-3xl border-dashed">
        <CardContent className="p-8 text-center text-xs text-zinc-500">
          Select target and environment to preview live blast-radius impact analysis.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-3xl" data-testid="blast-radius-card">
      <CardHeader className="p-6 pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <CardTitle className="text-base font-bold text-zinc-900 dark:text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <span>Blast-Radius Impact Analysis</span>
          </CardTitle>
          <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Target: <span className="font-mono font-semibold">{report.target_name || report.target_type}</span> in{" "}
            <span className="font-mono uppercase">{report.environment_slug}</span>
            {report.is_production && " (PRODUCTION)"}
          </CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <RiskBadge level={report.risk_level} score={report.risk_score} />
          <Badge variant="outline" className="font-mono text-[10px]">
            {report.total_affected_services} Services Impacted
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-6 pt-2 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 font-mono flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5" />
                <span>Directly Affected ({report.direct_services?.length || 0})</span>
              </span>
            </div>
            {(report.direct_services?.length || 0) === 0 ? (
              <p className="text-xs text-zinc-500">No direct service bindings.</p>
            ) : (
              <ul className="space-y-1.5">
                {report.direct_services.map((svc) => (
                  <li
                    key={svc.service_id}
                    className="flex items-center justify-between text-xs bg-white dark:bg-zinc-900 px-3 py-2 rounded-xl border border-zinc-200/80 dark:border-zinc-800"
                  >
                    <div>
                      <span className="font-semibold text-zinc-900 dark:text-white">{svc.name}</span>
                      <span className="ml-2 font-mono text-[11px] text-zinc-500">{svc.slug}</span>
                    </div>
                    <Badge variant="secondary" className="font-mono text-[10px]">
                      {svc.access_mode || `hop ${svc.distance}`}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 font-mono flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5" />
                <span>Transitive Callers ({report.transitive_services?.length || 0})</span>
              </span>
            </div>
            {(report.transitive_services?.length || 0) === 0 ? (
              <p className="text-xs text-zinc-500">No downstream transitive callers.</p>
            ) : (
              <ul className="space-y-1.5">
                {report.transitive_services.map((svc) => (
                  <li
                    key={svc.service_id}
                    className="text-xs bg-white dark:bg-zinc-900 px-3 py-2 rounded-xl border border-zinc-200/80 dark:border-zinc-800"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-zinc-900 dark:text-white">{svc.name}</span>
                      <Badge variant="outline" className="font-mono text-[10px]">
                        depth {svc.distance}
                      </Badge>
                    </div>
                    {svc.dependency_path?.length > 0 && (
                      <div className="text-[10px] font-mono text-zinc-500 mt-1">
                        {svc.dependency_path.join(" -> ")}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 font-mono flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            <span>Affected Engineering Teams ({report.affected_teams?.length || 0})</span>
          </span>
          {(report.affected_teams?.length || 0) === 0 ? (
            <p className="text-xs text-zinc-500">No external teams impacted.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {report.affected_teams.map((team) => (
                <div
                  key={team.team_id}
                  className="px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs flex items-center gap-2"
                >
                  <span className="font-semibold text-zinc-900 dark:text-white">{team.team_name}</span>
                  <span className="font-mono text-[10px] text-zinc-500">
                    ({team.service_slugs?.join(", ")})
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
