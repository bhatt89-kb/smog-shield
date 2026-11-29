import { NextRequest, NextResponse } from "next/server";
import { LifestyleInputSchema } from "@/lib/schemas";
import { rateLimit } from "@/lib/rateLimit";
import { fetchAqi } from "@/lib/aqi";
import { generateAdvice } from "@/lib/gemini";
import { getDemoAdvice } from "@/lib/demoAdvice";
import { cacheGet, cacheKey, cacheSet } from "@/lib/adviceCache";
import { detectInjectionPatterns } from "@/lib/security";
import { errorResponse, successResponse, validateRequestHeaders } from "@/lib/middleware";
import type { Advice, Aqi, LifestyleInput } from "@/lib/schemas";

export const runtime = "nodejs";
export const maxDuration = 30; // seconds; avoids silent timeouts on slow model calls

const MAX_BODY = 2_000; // characters
const PLACEHOLDER_AQI_INDEX = 4; // shown only when live air data is unavailable

type CachedPayload = { aqi: Aqi; advice: Advice };

/** First IP in `x-forwarded-for`, or "anon" when the header is missing. */
function getClientIp(req: NextRequest): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "anon";
}

/**
 * Extracts an error code from an unknown error.
 * AqiError carries `.code`; plain Errors (and test mocks) carry the same value in `.message`.
 */
function getErrorCode(e: unknown): string {
  if (typeof e === "object" && e !== null && "code" in e) {
    return String((e as { code: unknown }).code);
  }
  return e instanceof Error ? e.message : "";
}

/** Error message that is safe to log (never sent to the client). */
function getErrorMessage(e: unknown): string {
  return e instanceof Error ? e.message : "unknown";
}

/**
 * General-guidance response used when live data or the AI step fails.
 * Uses real air data when we have it; otherwise a placeholder
 * (`aqiUnavailable` tells the UI to hide the numbers).
 */
function fallbackResponse(input: LifestyleInput, aqi: Aqi | null) {
  return successResponse({
    aqi: aqi ?? { city: input.city, aqiIndex: PLACEHOLDER_AQI_INDEX, pm25: 0, pm10: 0 },
    aqiUnavailable: aqi === null,
    advice: getDemoAdvice(input.language), // Hindi fallback when language is "hi"
    fallback: true,
  });
}

/** Reads and parses the JSON body, returning an error response if it is too large or invalid. */
async function readBody(req: NextRequest): Promise<{ body: unknown } | { error: NextResponse }> {
  const text = await req.text();
  if (text.length > MAX_BODY) {
    return { error: errorResponse("Payload too large", 413) };
  }
  try {
    return { body: JSON.parse(text) };
  } catch {
    return { error: errorResponse("Invalid JSON", 400) };
  }
}

/** Fetches live air data and AI advice, falling back to general guidance if either step fails. */
async function buildResponse(
  input: LifestyleInput,
  cacheId: string,
  keys: { gemini: string; weather: string },
) {
  // Declared outside the try so the fallback can reuse real air data
  // when only the AI step fails.
  let aqi: Aqi | null = null;

  try {
    aqi = await fetchAqi(input.city, keys.weather);
    const advice = await generateAdvice(input, aqi, keys.gemini);
    const payload: CachedPayload = { aqi, advice };
    cacheSet(cacheId, payload); // fallback answers are never cached
    return successResponse(payload);
  } catch (e) {
    if (getErrorCode(e) === "city_not_found") {
      return errorResponse("We couldn't find that city.", 404);
    }

    // Log which step failed; never leak internals to the client
    console.error("generate_failed", aqi ? "advice" : "aqi", getErrorMessage(e));

    if (process.env.DEMO_FALLBACK !== "false") {
      return fallbackResponse(input, aqi);
    }
    return errorResponse("Could not generate advice right now. Please try again.", 502);
  }
}

export async function POST(req: NextRequest) {
  try {
    const headerValidation = validateRequestHeaders(req);
    if (!headerValidation.valid) {
      return errorResponse(headerValidation.error || "Invalid request", 400);
    }

    // Prefixed so this endpoint has its own bucket (city autocomplete does not use it up)
    const rl = rateLimit(`generate:${getClientIp(req)}`);
    if (!rl.ok) {
      return errorResponse("Too many requests. Please wait.", 429, {
        "Retry-After": String(rl.retryAfterSec),
      });
    }

    const read = await readBody(req);
    if ("error" in read) return read.error;

    const parsed = LifestyleInputSchema.safeParse(read.body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid input",
          issues: parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        { status: 400 },
      );
    }
    const input = parsed.data;

    const injectionCheck = detectInjectionPatterns(input.city);
    if (!injectionCheck.safe) {
      console.warn(`Injection attempt detected: ${injectionCheck.reason}`);
      return errorResponse("Invalid city name detected", 400);
    }

    const gemini = process.env.GEMINI_API_KEY;
    const weather = process.env.OPENWEATHER_API_KEY;
    if (!gemini || !weather) {
      return errorResponse("Server misconfigured", 500);
    }

    // Same inputs within 10 minutes reuse the last real result (faster, saves AI quota).
    // The rate limiter above still runs first, so this cannot be used to bypass it.
    // The cache key includes `language`, so English and Hindi results never mix.
    const cacheId = cacheKey({ ...input, city: input.city.toLowerCase() });
    const cached = cacheGet<CachedPayload>(cacheId);
    if (cached) {
      return successResponse(cached, { "X-Cache": "HIT" });
    }

    return await buildResponse(input, cacheId, { gemini, weather });
  } catch (e) {
    console.error("generate_crashed", e instanceof Error ? e.message : e);
    return errorResponse("Unexpected server error. Please try again.", 500);
  }
}
