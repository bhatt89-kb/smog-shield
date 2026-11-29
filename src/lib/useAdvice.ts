"use client";
import { useCallback, useRef, useState } from "react";
import { readJson } from "@/lib/http";
import { mark, measure } from "@/lib/performance";
import type { Advice, Aqi, LifestyleInput } from "@/lib/schemas";

export type AdviceResult = { aqi: Aqi; advice: Advice; fallback?: boolean };

type ApiResponse = Partial<AdviceResult> & { error?: string };

/** Turns a failed or incomplete API response into a user-facing message. */
function describeFailure(res: Response, json: ApiResponse | null): string {
  if (json?.error) return json.error;
  return res.ok
    ? "The server sent an empty response. Please try again."
    : `Request failed (${res.status}). Please try again.`;
}

/**
 * Owns the request lifecycle for `/api/generate`: loading and error state, the latest
 * result, the language it was requested in, and a ref that receives focus once results arrive.
 */
export function useAdvice() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AdviceResult | null>(null);
  const [lang, setLang] = useState<LifestyleInput["language"]>("en");
  const resultRef = useRef<HTMLDivElement>(null);

  const submit = useCallback(async (input: LifestyleInput) => {
    mark("advice-request-start");
    setLoading(true);
    setError(null);
    setData(null);
    setLang(input.language);

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const json = await readJson<ApiResponse>(res);

      if (!res.ok || !json?.advice || !json.aqi) {
        throw new Error(describeFailure(res, json));
      }

      setData(json as AdviceResult);
      measure("advice-request", "advice-request-start");

      // Move focus to the results once they have rendered (keyboard / screen-reader users)
      setTimeout(() => resultRef.current?.focus(), 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, []);

  return { loading, error, data, lang, resultRef, submit };
}
