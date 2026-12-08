"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, Lock, Plus, Trash2, Info } from "lucide-react";
import { money } from "@/lib/utils";
import { useAuthFetch } from "@/hooks/useAuthFetch";

/*
QuickStartCheckIn:
  The first check-in for a user who has no accounts or assets yet. Instead of
  making them add every account in the Account Ledger and then re-enter the
  same balances in the 4-step check-in, this one screen creates the accounts
  and locks the first snapshot together.
*/

type Category = "Cash" | "Investment" | "Liability";

interface Row {
  key: number;
  name: string;
  /** Shown greyed out; used as the account name when the user leaves the name blank. */
  suggestedName: string;
  category: Category;
  balance: string;
  /** Set once the account has been created, so a retry never creates it twice. */
  savedId?: number;
}

const CATEGORY_LABEL: Record<Category, string> = {
  Cash: "Cash",
  Investment: "Investment",
  Liability: "Debt",
};

const SUGGESTED_ROWS: Omit<Row, "key">[] = [
  { name: "", suggestedName: "Everyday account", category: "Cash", balance: "" },
  { name: "", suggestedName: "Savings account", category: "Cash", balance: "" },
  { name: "", suggestedName: "Super", category: "Investment", balance: "" },
  { name: "", suggestedName: "HECS-HELP debt", category: "Liability", balance: "" },
];

const NOTE_MAX = 280;
// Matches the Account Ledger limit.
const MAX_ACCOUNTS = 10;

function hasBalance(row: Row) {
  return row.balance.trim() !== "" && !Number.isNaN(parseFloat(row.balance));
}

export default function QuickStartCheckIn({
  userName,
  onDone,
  onExit,
}: {
  userName: string | null;
  onDone: () => void;
  onExit: () => void;
}) {
  const authFetch = useAuthFetch();
  const [rows, setRows] = useState<Row[]>(SUGGESTED_ROWS.map((r, i) => ({ ...r, key: i })));
  const [nextKey, setNextKey] = useState(SUGGESTED_ROWS.length);
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filled = rows.filter(hasBalance);
  const total = (cat: Category) =>
    filled.filter((r) => r.category === cat).reduce((s, r) => s + (parseFloat(r.balance) || 0), 0);
  const netWorth = total("Cash") + total("Investment") - total("Liability");

  function updateRow(key: number, patch: Partial<Row>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function removeRow(key: number) {
    setRows((prev) => prev.filter((r) => r.key !== key));
  }

  function addRow() {
    setRows((prev) => [...prev, { key: nextKey, name: "", suggestedName: "Account name", category: "Cash", balance: "" }]);
    setNextKey((k) => k + 1);
  }

  async function handleLock() {
    setIsSubmitting(true);
    setError(null);
    try {
      // 1. Create the accounts that have a balance (skipping any already saved by an earlier attempt).
      for (const row of filled) {
        if (row.savedId !== undefined) continue;
        const name = (row.name.trim() || row.suggestedName).slice(0, 50);
        const res = await authFetch("/accounts/", {
          method: "POST",
          body: JSON.stringify({
            name,
            category: row.category,
            balance: Math.abs(parseFloat(row.balance) || 0),
            total_contributions: 0,
          }),
        });
        if (!res.ok) throw new Error(`Couldn't save "${name}".`);
        const created = await res.json();
        updateRow(row.key, { savedId: created.id });
        row.savedId = created.id;
      }

      // 2. Lock the snapshot. The backend totals the accounts it now holds.
      const snapRes = await authFetch("/snapshots/", {
        method: "POST",
        body: JSON.stringify({ note: note.trim() || null }),
      });
      if (!snapRes.ok) {
        const data = await snapRes.json().catch(() => ({}));
        throw new Error(typeof data.detail === "string" ? data.detail : "Couldn't lock your snapshot.");
      }
      onDone();
    } catch (err) {
      console.error("First check-in failed:", err);
      setError(
        `${err instanceof Error ? err.message : "Something went wrong."} Your entries are still here, so you can try again.`
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <div className="mb-8 space-y-2">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Step 2 of 2 · First check-in</span>
          <button type="button" onClick={onExit} className="text-sm text-muted-foreground hover:text-foreground transition-colors">
            Do this later
          </button>
        </div>
        <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
          <div className="h-full w-full rounded-full bg-primary" />
        </div>
      </div>

      <div className="mb-6 space-y-2">
        <h1 className="text-2xl font-bold">
          {userName ? `Let’s see where you’re at, ${userName}.` : "Let’s see where you’re at."}
        </h1>
        <p className="text-muted-foreground">
          Open your banking app and type in what you have and what you owe today. Rough numbers are
          fine for your starting point. Leave a row blank to skip it.
        </p>
      </div>

      <Card>
        <CardContent className="pt-6 space-y-3">
          <div className="hidden sm:grid grid-cols-[1fr_130px_140px_36px] gap-2 px-1 text-xs font-medium text-muted-foreground uppercase tracking-wider">
            <span>Account</span>
            <span>Type</span>
            <span className="text-right">Balance ($)</span>
            <span className="sr-only">Remove</span>
          </div>

          {rows.map((row, i) => (
            <div key={row.key} className="grid grid-cols-[1fr_36px] sm:grid-cols-[1fr_130px_140px_36px] gap-2 items-center">
              <Input
                aria-label={`Account ${i + 1} name`}
                placeholder={row.suggestedName}
                value={row.name}
                maxLength={50}
                disabled={row.savedId !== undefined}
                onChange={(e) => updateRow(row.key, { name: e.target.value })}
                className="col-span-1"
              />
              <select
                aria-label={`Account ${i + 1} type`}
                value={row.category}
                disabled={row.savedId !== undefined}
                onChange={(e) => updateRow(row.key, { category: e.target.value as Category })}
                className="order-3 sm:order-none h-9 rounded-md border border-input bg-transparent px-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              >
                {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
                  <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>
                ))}
              </select>
              <Input
                aria-label={`Account ${i + 1} balance`}
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={row.balance}
                disabled={row.savedId !== undefined}
                onChange={(e) => updateRow(row.key, { balance: e.target.value })}
                className="order-4 sm:order-none text-right"
              />
              <button
                type="button"
                aria-label={`Remove account ${i + 1}`}
                onClick={() => removeRow(row.key)}
                disabled={row.savedId !== undefined}
                className="order-2 sm:order-none h-9 w-9 flex items-center justify-center rounded-md text-muted-foreground hover:text-red-600 hover:bg-red-50 disabled:opacity-30"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}

          <Button type="button" variant="outline" size="sm" onClick={addRow} disabled={rows.length >= MAX_ACCOUNTS} className="mt-1">
            <Plus className="h-4 w-4 mr-1" /> Add another account
          </Button>

          <div className="flex items-start gap-2 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2.5 text-xs text-blue-700">
            <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
            <p>
              Enter debts as the amount you owe, without a minus sign. You can add physical assets like a
              car or laptop from your dashboard afterwards.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardContent className="pt-6 space-y-2">
          <Label htmlFor="first-checkin-note" className="text-sm font-medium">
            Anything worth remembering about this month?{" "}
            <span className="text-muted-foreground font-normal">(optional)</span>
          </Label>
          <textarea
            id="first-checkin-note"
            rows={2}
            maxLength={NOTE_MAX}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Starting point. Rough numbers, will refine next month."
            className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-400 transition-all resize-none"
          />
        </CardContent>
      </Card>

      <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 flex items-center justify-between" aria-live="polite">
        <span className="text-sm font-medium text-emerald-800">Your starting net worth</span>
        <span className={`text-2xl font-bold ${netWorth < 0 ? "text-red-600" : "text-emerald-700"}`}>
          {netWorth < 0 ? "−" : ""}${money(Math.abs(netWorth))}
        </span>
      </div>
      {netWorth < 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          Starting below zero is normal for students with HECS. What matters is the trend from here.
        </p>
      )}

      {error && (
        <div role="alert" className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">
          {error}
        </div>
      )}

      <div className="flex justify-end mt-6">
        <Button size="lg" onClick={handleLock} disabled={isSubmitting || filled.length === 0}>
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving…
            </>
          ) : (
            <>
              <Lock className="h-4 w-4 mr-2" /> Lock my first snapshot
            </>
          )}
        </Button>
      </div>
      {filled.length === 0 && (
        <p className="mt-2 text-xs text-right text-muted-foreground">Enter at least one balance to continue.</p>
      )}
    </div>
  );
}
