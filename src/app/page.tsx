"use client";
import dynamic from "next/dynamic";
import Hero from "@/components/Hero";
import AqiSummary from "@/components/AqiSummary";
import LifestyleForm from "@/components/LifestyleForm";
import ActionCard from "@/components/ActionCard";
import ImpactChart from "@/components/ImpactChart";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { useAdvice } from "@/lib/useAdvice";
import { buildLedger } from "@/lib/stats";

// Lazy load heavy components only when needed
const ThoughtLine = dynamic(() => import("@/components/ThoughtLine"), { ssr: false });
const StatsLedger = dynamic(() => import("@/components/StatsLedger"), { ssr: false });

const STEPS = ["Checking live air quality", "Matching your household", "Drafting your action plan"];

export default function Home() {
  const reduced = useReducedMotion();
  const { loading, error, data, lang, resultRef, submit } = useAdvice();

  return (
    <ErrorBoundary>
      <Hero />

      <LifestyleForm onSubmit={submit} loading={loading} />

      {/* Screen-reader status; the visual progress line is below */}
      <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {loading
          ? "Analysing air quality and building your plan"
          : data
            ? "Your action plan is ready"
            : ""}
      </p>

      <div className="mt-4">
        {error && (
          <p role="alert" className="rounded-md bg-red-950 p-3 text-red-200">
            {error}
          </p>
        )}
      </div>

      {(loading || data) && (
        <div className="mt-6">
          {reduced ? (
            <p className="text-neutral-200">{loading ? "Analysing…" : "Plan ready."}</p>
          ) : (
            <ThoughtLine
              working={loading}
              steps={STEPS}
              label="Analysing…"
              doneLabel="Planned in"
              glyph="sparkle"
              fontSize={16}
              breathPeriod={1.6}
              breathDepth={0.45}
              settleDuration={350}
              settleBlur={2}
              collapsible
              collapseOnSettle
              showTimer
            />
          )}
        </div>
      )}

      {data && (
        <div
          ref={resultRef}
          tabIndex={-1}
          lang={data.fallback ? "en" : lang}
          className="mt-8 space-y-6 outline-none"
        >
          <AqiSummary result={data} />

          <StatsLedger
            title="Your air and your plan, by the numbers"
            rows={buildLedger(data.aqi, data.advice, data.fallback)}
            note="WHO figures are the 2021 24-hour guidelines; live readings are a current snapshot. Impact figures are estimates."
          />

          <ImpactChart actions={data.advice.actions} />

          <section aria-labelledby="plan-h" className="space-y-4">
            <h2 id="plan-h" className="text-xl font-semibold">
              Your action plan
            </h2>
            {data.advice.actions.map((a) => (
              <ActionCard key={a.id} action={a} />
            ))}
          </section>
        </div>
      )}
    </ErrorBoundary>
  );
}
