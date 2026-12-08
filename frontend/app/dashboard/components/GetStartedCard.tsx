"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Circle, X } from "lucide-react";
import { useAuthFetch } from "@/hooks/useAuthFetch";

/*
GetStartedCard:
  A short checklist for new users, shown instead of starting the guided tour
  automatically. It hides itself once every item is done or the user dismisses it.
*/

const DISMISS_KEY = "stufin:get-started-dismissed";

interface Item {
  id: string;
  label: string;
  done: boolean;
  action: React.ReactNode;
}

function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function GetStartedCard({ onStartTour }: { onStartTour: () => void }) {
  const authFetch = useAuthFetch();
  const [status, setStatus] = useState<{
    checkedIn: boolean;
    hasIncome: boolean;
    hasAsset: boolean;
    tourDone: boolean;
  } | null>(null);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    setDismissed(localStorage.getItem(DISMISS_KEY) === "1");
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      authFetch("/snapshots/").then((r) => r.json()),
      authFetch("/budget/preferences").then((r) => r.json()),
      authFetch("/assets/").then((r) => r.json()),
    ])
      .then(([snaps, pref, assets]) => {
        if (cancelled) return;
        setStatus({
          checkedIn: Array.isArray(snaps) && snaps.length > 0,
          hasIncome:
            (pref?.income_type ?? "").toLowerCase() === "casual" || Number(pref?.salary_amount) > 0,
          hasAsset: Array.isArray(assets) && assets.length > 0,
          tourDone: pref?.tutorial_completed === true,
        });
      })
      .catch((err) => console.error("Get started checklist:", err));
    return () => {
      cancelled = true;
    };
  }, [authFetch]);

  if (dismissed || !status) return null;

  const items: Item[] = [
    {
      id: "check-in",
      label: "Do your first check-in",
      done: status.checkedIn,
      action: <Link href="/check-in" className="text-emerald-700 hover:underline">Start</Link>,
    },
    {
      id: "income",
      label: "Add your pay to the budget splitter",
      done: status.hasIncome,
      action: (
        <button type="button" onClick={() => scrollTo("tour-budget-splitter")} className="text-emerald-700 hover:underline">
          Show me
        </button>
      ),
    },
    {
      id: "asset",
      label: "Add a physical asset, like a car or laptop (optional)",
      done: status.hasAsset,
      action: (
        <button type="button" onClick={() => scrollTo("tour-asset-ledger")} className="text-emerald-700 hover:underline">
          Show me
        </button>
      ),
    },
    {
      id: "tour",
      label: "Take the 1-minute tour",
      done: status.tourDone,
      action: (
        <button type="button" onClick={onStartTour} className="text-emerald-700 hover:underline">
          Start tour
        </button>
      ),
    },
  ];

  const doneCount = items.filter((i) => i.done).length;
  if (doneCount === items.length) return null;

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, "1");
    setDismissed(true);
  }

  return (
    <section aria-labelledby="get-started-title" className="rounded-lg border border-emerald-200 bg-white p-4 mt-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="get-started-title" className="text-sm font-semibold text-slate-900">
            Get started
          </h2>
          <p className="text-xs text-muted-foreground">{doneCount} of {items.length} done</p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Hide the get started checklist"
          className="text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {items.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 rounded-md border border-slate-100 px-3 py-2 text-sm">
            <span className="flex items-center gap-2">
              {item.done ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden />
              ) : (
                <Circle className="h-4 w-4 text-slate-300 shrink-0" aria-hidden />
              )}
              <span className={item.done ? "text-muted-foreground line-through" : "text-slate-800"}>
                {item.label}
                <span className="sr-only">{item.done ? " (done)" : " (to do)"}</span>
              </span>
            </span>
            {!item.done && <span className="shrink-0 text-xs font-medium">{item.action}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
