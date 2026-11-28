"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sparkles, X, ChevronLeft, ChevronRight } from "lucide-react";

interface TourStep {
  target: string;
  title: string;
  description: string;
  preferPlacement: "bottom" | "right" | "top";
}

const TOUR_STEPS: TourStep[] = [
  {
    target: "project-switcher",
    title: "Project Switcher",
    description:
      "Switch between your projects or select '+ Create Project...' to provision a new workspace with DEV, QA, UAT, and PROD environments.",
    preferPlacement: "bottom",
  },
  {
    target: "sidebar-nav",
    title: "Control Plane Navigation",
    description:
      "Browse Teams, Microservices, Infrastructure, Topology Graph, Config Diffs, Change Requests, RBAC Access Control, and Audit Logs. Hover any item for quick hints.",
    preferPlacement: "right",
  },
  {
    target: "notifications",
    title: "Notifications Bell",
    description:
      "Opens your real-time alert inbox for blast-radius changes, pending approval reviews, and expiring temporary access leases.",
    preferPlacement: "bottom",
  },
  {
    target: "theme-toggle",
    title: "Theme Switcher",
    description:
      "Instantly toggles the control plane between Light and Dark appearance.",
    preferPlacement: "bottom",
  },
  {
    target: "sign-out",
    title: "Sign Out",
    description:
      "Safely ends your authenticated browser session and revokes your server-side session token.",
    preferPlacement: "bottom",
  },
  {
    target: "tour-help",
    title: "Button Guide & Replay",
    description:
      "Click this '?' button anytime if you want to replay these control tooltips later.",
    preferPlacement: "bottom",
  },
];

interface HighlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface FirstLoginTooltipsProps {
  userId: string;
}

const STORAGE_PREFIX = "iconfigly_onboarding_seen_";

/**
 * Non-blocking interactive tooltip walkthrough automatically shown on a user's first login.
 */
export function FirstLoginTooltips({ userId }: FirstLoginTooltipsProps) {
  const storageKey = `${STORAGE_PREFIX}${userId}`;
  const [active, setActive] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<HighlightRect | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const seen = window.localStorage.getItem(storageKey);
        if (!seen) {
          setStepIndex(0);
          setActive(true);
        }
      } catch {
        // Ignore storage failures in restricted contexts
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [storageKey]);

  useEffect(() => {
    const onReplay = () => {
      setStepIndex(0);
      setActive(true);
    };
    window.addEventListener("iconfigly:start-tour", onReplay);
    return () => window.removeEventListener("iconfigly:start-tour", onReplay);
  }, []);

  const currentStep = TOUR_STEPS[stepIndex];

  const syncTargetRect = useCallback(() => {
    if (!active || !currentStep) {
      setRect(null);
      return;
    }

    const el = document.querySelector(`[data-tour="${currentStep.target}"]`);
    if (!el) {
      setRect(null);
      return;
    }

    const box = el.getBoundingClientRect();
    setRect({
      top: box.top,
      left: box.left,
      width: box.width,
      height: box.height,
    });
  }, [active, currentStep]);

  useEffect(() => {
    const frameId = window.requestAnimationFrame(syncTargetRect);
    if (!active) {
      return () => window.cancelAnimationFrame(frameId);
    }

    window.addEventListener("resize", syncTargetRect);
    window.addEventListener("scroll", syncTargetRect, true);
    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", syncTargetRect);
      window.removeEventListener("scroll", syncTargetRect, true);
    };
  }, [active, syncTargetRect]);

  const dismissTour = () => {
    setActive(false);
    try {
      window.localStorage.setItem(storageKey, "1");
    } catch {
      // Ignore storage failures
    }
  };

  if (!active || !currentStep) {
    return null;
  }

  const cardWidth = 320;
  let cardStyle: React.CSSProperties = {
    bottom: "1.25rem",
    right: "1.25rem",
  };

  if (rect && typeof window !== "undefined") {
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;

    if (currentStep.preferPlacement === "right") {
      const left = Math.min(rect.left + rect.width + 14, viewportW - cardWidth - 16);
      const top = Math.min(Math.max(rect.top + 8, 76), viewportH - 220);
      cardStyle = { top, left };
    } else {
      const top = Math.min(rect.top + rect.height + 12, viewportH - 210);
      const left = Math.min(Math.max(rect.left, 16), viewportW - cardWidth - 16);
      cardStyle = { top, left };
    }
  }

  const isLast = stepIndex === TOUR_STEPS.length - 1;

  return (
    <div
      data-testid="first-login-tour"
      className="pointer-events-none fixed inset-0 z-50"
      aria-live="polite"
    >
      {rect && (
        <div
          className="pointer-events-none fixed rounded-xl ring-2 ring-[#5b1ee6] dark:ring-[#b8f400] ring-offset-2 ring-offset-white dark:ring-offset-zinc-950 transition-all duration-200"
          style={{
            top: rect.top - 2,
            left: rect.left - 2,
            width: rect.width + 4,
            height: rect.height + 4,
          }}
        />
      )}

      <div
        role="dialog"
        aria-label={`Control guide: ${currentStep.title}`}
        style={{ ...cardStyle, width: cardWidth }}
        className="pointer-events-auto fixed rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-4 shadow-2xl transition-all duration-200"
      >
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#5b1ee6] text-[#b8f400]">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
            <div>
              <span className="block text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Quick Guide · {stepIndex + 1} / {TOUR_STEPS.length}
              </span>
              <h3 className="text-xs font-bold text-zinc-900 dark:text-white leading-tight">
                {currentStep.title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissTour}
            aria-label="Close guide"
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed mb-3.5">
          {currentStep.description}
        </p>

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={dismissTour}
            className="text-[11px] font-medium text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200 cursor-pointer"
          >
            Skip tour
          </button>

          <div className="flex items-center gap-1.5">
            {stepIndex > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="h-7 px-2 text-[11px] gap-1"
              >
                <ChevronLeft className="w-3 h-3" />
                <span>Back</span>
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              onClick={() => {
                if (isLast) {
                  dismissTour();
                } else {
                  setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
                }
              }}
              className="h-7 px-2.5 text-[11px] gap-1"
            >
              <span>{isLast ? "Got it" : "Next"}</span>
              {!isLast && <ChevronRight className="w-3 h-3" />}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

