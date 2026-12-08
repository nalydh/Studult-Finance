"use client";

import React, { useState, ChangeEvent, FormEvent } from "react";
import SplitSelector from "./components/SplitSelector";
import { SPLIT_OPTIONS } from "../../components/StrategyPresets";
import { CUSTOM_SPLIT_ID } from "../../components/StrategyPresets";
import { useRouter } from "next/navigation";
import { useAuthFetch } from "@/hooks/useAuthFetch";
import { Loader2, ArrowRight, Briefcase, Calendar, HandCoins, ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export interface BudgetForm {
  needsPct: string;
  wantsPct: string;
  savingsPct: string;
}

// Moderate Saver (50/30/20) is pre-selected so a new user can finish setup
// with a single click. Everything here can be changed later in Budget Settings.
const DEFAULT_SPLIT_ID = 3;

export default function WelcomePage() {
  const router = useRouter();
  const authFetch = useAuthFetch();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Budget split
  const [form, setForm] = useState<BudgetForm>({
    needsPct: "",
    wantsPct: "",
    savingsPct: "",
  });
  const [selected, setSelected] = useState<number | null>(DEFAULT_SPLIT_ID);

  // Optional details — collapsed by default
  const [showDetails, setShowDetails] = useState(false);
  const [incomeType, setIncomeType] = useState("Salary");
  const [salaryAmount, setSalaryAmount] = useState("");
  const [salaryFrequency, setSalaryFrequency] = useState("Monthly");
  const [weekStartsOn, setWeekStartsOn] = useState("Monday");

  function handleSelect(option: { id?: number }) {
    if (option.id !== undefined) {
      setSelected(option.id);
    } else {
      setSelected(CUSTOM_SPLIT_ID);
    }
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  }

  const isSplitValid = () => {
    if (selected === null) return false;
    if (selected === CUSTOM_SPLIT_ID) {
      const n = Number(form.needsPct);
      const w = Number(form.wantsPct);
      const s = Number(form.savingsPct);
      return n > 0 && w > 0 && s > 0 && n + w + s === 100;
    }
    return true;
  };

  // Income is optional: a blank salary is fine and can be added later.
  const isIncomeValid = () => {
    if (incomeType !== "Salary" || salaryAmount === "") return true;
    return Number(salaryAmount) > 0;
  };

  async function handleSubmit() {
    setIsSubmitting(true);
    setApiError(null);

    let strategy_name = "Custom";
    let needs_pct = Number(form.needsPct);
    let wants_pct = Number(form.wantsPct);
    let savings_pct = Number(form.savingsPct);

    if (selected !== CUSTOM_SPLIT_ID) {
      const preset = SPLIT_OPTIONS.find((o) => o.id === selected);
      if (preset) {
        strategy_name = preset.label;
        needs_pct = preset.value.needs;
        wants_pct = preset.value.wants;
        savings_pct = preset.value.savings;
      }
    }

    const hasSalary = incomeType === "Salary" && Number(salaryAmount) > 0;

    const payload = {
      strategy_name,
      needs_pct,
      wants_pct,
      savings_pct,
      income_type: incomeType,
      salary_amount: hasSalary ? Number(salaryAmount) : 0,
      salary_frequency: hasSalary ? salaryFrequency : null,
      week_starts_on: weekStartsOn,
      // The guided tour no longer starts on its own; the dashboard shows a
      // "Get started" checklist instead and the tour stays on the help button.
      tutorial_completed: false,
    };

    try {
      const response = await authFetch("/budget/preferences", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        const errorMessage = errorData?.detail || `Backend returned error ${response.status}`;
        setApiError(errorMessage);
        setIsSubmitting(false);
        return;
      }

      // Straight into the first check-in: that is the moment the app proves its value.
      router.push("/check-in");
    } catch (error) {
      console.error("POST ERROR:", error);
      if (error instanceof Error && error.message === "Not authenticated") {
        setApiError("Your session is still loading. Please wait a moment and try again.");
      } else {
        setApiError("A network error occurred. Please try again.");
      }
      setIsSubmitting(false);
    }
  }

  const canContinue = isSplitValid() && isIncomeValid() && !isSubmitting;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-100 flex flex-col">
        <div className="p-6 md:p-8 space-y-6">
          <div>
            <p className="text-sm font-semibold text-emerald-600">Step 1 of 2</p>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900 mt-1">
              How should your pay be split?
            </h1>
            <p className="text-slate-600 mt-2">
              We&apos;ve picked the 50/30/20 split most people start with. Keep it, or choose another.
              Next, you&apos;ll do your first check-in to see your net worth.
            </p>
          </div>

          <SplitSelector
            form={form}
            selected={selected}
            setSelected={setSelected}
            handleSelect={handleSelect}
            handleChange={handleChange}
            handleSubmit={(e: FormEvent<HTMLFormElement>) => e.preventDefault()}
            hideSubmit={true}
          />

          {/* Optional details */}
          <div className="rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setShowDetails((v) => !v)}
              aria-expanded={showDetails}
              aria-controls="welcome-optional-details"
              className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left"
            >
              <span className="text-sm font-medium text-slate-700">
                Add your income and week start{" "}
                <span className="font-normal text-slate-500">(optional, you can do this later)</span>
              </span>
              <ChevronDown
                className={`h-4 w-4 text-slate-500 transition-transform ${showDetails ? "rotate-180" : ""}`}
              />
            </button>

            {showDetails && (
              <div id="welcome-optional-details" className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-5">
                <fieldset className="space-y-2">
                  <legend className="text-sm font-semibold text-slate-700">How do you get paid?</legend>
                  <div className="flex gap-3">
                    <label className={`flex-1 border rounded-lg p-3 cursor-pointer transition-all ${incomeType === "Salary" ? "border-emerald-500 bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500" : "border-slate-200 hover:border-slate-300"}`}>
                      <div className="flex items-center gap-2">
                        <Briefcase className="w-4 h-4" />
                        <span className="font-semibold text-sm">Salary</span>
                      </div>
                      <p className="text-xs text-slate-500">Same amount each pay</p>
                      <input type="radio" name="incomeType" value="Salary" className="sr-only" checked={incomeType === "Salary"} onChange={(e) => setIncomeType(e.target.value)} />
                    </label>
                    <label className={`flex-1 border rounded-lg p-3 cursor-pointer transition-all ${incomeType === "Casual" ? "border-emerald-500 bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500" : "border-slate-200 hover:border-slate-300"}`}>
                      <div className="flex items-center gap-2">
                        <HandCoins className="w-4 h-4" />
                        <span className="font-semibold text-sm">Casual</span>
                      </div>
                      <p className="text-xs text-slate-500">Changes each pay</p>
                      <input type="radio" name="incomeType" value="Casual" className="sr-only" checked={incomeType === "Casual"} onChange={(e) => setIncomeType(e.target.value)} />
                    </label>
                  </div>
                </fieldset>

                {incomeType === "Salary" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label htmlFor="salary-amount" className="text-sm font-semibold text-slate-700">Pay amount (after tax)</label>
                      <Input
                        id="salary-amount"
                        type="number"
                        min="0"
                        placeholder="0.00"
                        value={salaryAmount}
                        onChange={(e) => setSalaryAmount(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="salary-frequency" className="text-sm font-semibold text-slate-700">How often</label>
                      <select
                        id="salary-frequency"
                        className="w-full border border-slate-200 rounded-md p-2 outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                        value={salaryFrequency}
                        onChange={(e) => setSalaryFrequency(e.target.value)}
                      >
                        <option value="Weekly">Weekly</option>
                        <option value="Fortnightly">Fortnightly</option>
                        <option value="Monthly">Monthly</option>
                        <option value="Yearly">Yearly</option>
                      </select>
                    </div>
                  </div>
                )}

                <fieldset className="space-y-2">
                  <legend className="text-sm font-semibold text-slate-700">Your budget week starts on</legend>
                  <div className="flex gap-3">
                    {["Monday", "Sunday"].map((day) => (
                      <label key={day} className={`flex-1 border rounded-lg p-3 cursor-pointer text-center text-sm font-semibold transition-all ${weekStartsOn === day ? "border-emerald-500 bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500" : "border-slate-200 hover:border-slate-300"}`}>
                        <Calendar className="w-4 h-4 inline mr-1.5 -mt-0.5" />
                        {day}
                        <input type="radio" name="weekStartsOn" value={day} className="sr-only" checked={weekStartsOn === day} onChange={(e) => setWeekStartsOn(e.target.value)} />
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>
            )}
          </div>

          {apiError && (
            <div role="alert" className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">
              <span className="font-semibold">Error:</span> {apiError}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-100">
            <p className="text-sm text-slate-500">You can change any of this later from your dashboard.</p>
            <Button
              onClick={handleSubmit}
              className="bg-emerald-600 hover:bg-emerald-700 text-white min-w-[200px]"
              disabled={!canContinue}
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  Continue to first check-in <ArrowRight className="w-4 h-4 ml-2" />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
