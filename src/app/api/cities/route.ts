import { NextRequest, NextResponse } from "next/server";
import { CitySchema } from "@/lib/schemas";
import { rateLimit } from "@/lib/rateLimit";
import { errorResponse, successResponse, validateRequestHeaders } from "@/lib/middleware";
import { detectInjectionPatterns } from "@/lib/security";

export const runtime = "nodejs";

const GEO_URL = "https://api.openweathermap.org/geo/1.0/direct";
const MAX_SUGGESTIONS = 5;
const GEO_TIMEOUT_MS = 4_000;
const GEO_REVALIDATE_SEC = 3_600; // city lookups rarely change; cache for an hour
const RATE_LIMIT = { capacity: 20, refillPerSec: 20 / 60 }; // 20 requests per minute

type GeoItem = { name?: string; state?: string; country?: string };
type Suggestion = { label: string; value: string };

/** Empty suggestion list with the given status, the shape the client expects on any failure. */
const emptySuggestions = (status: number, headers?: Record<string, string>) =>
  NextResponse.json({ suggestions: [] }, { status, headers });

/** First IP in `x-forwarded-for`, or "anon" when the header is missing. */
function getClientIp(req: NextRequest): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "anon";
}

/** Calls the OpenWeather geocoding API and returns the raw list of matches. */
async function fetchGeoItems(query: string, apiKey: string): Promise<GeoItem[]> {
  const url = `${GEO_URL}?q=${encodeURIComponent(query)}&limit=${MAX_SUGGESTIONS}&appid=${apiKey}`;
  const res = await fetch(url, {
    signal: AbortSignal.timeout(GEO_TIMEOUT_MS),
    next: { revalidate: GEO_REVALIDATE_SEC },
  });
  if (!res.ok) throw new Error("geo_failed");

  const raw: unknown = await res.json();
  return Array.isArray(raw) ? raw : [];
}

/** Maps geocoding results to label/value pairs, dropping incomplete entries and duplicates. */
function toSuggestions(items: GeoItem[]): Suggestion[] {
  const byLabel = new Map<string, Suggestion>();

  for (const g of items) {
    if (typeof g.name !== "string" || typeof g.country !== "string") continue;

    const label = [g.name, g.state, g.country].filter(Boolean).join(", ");
    if (!byLabel.has(label)) {
      byLabel.set(label, { label, value: `${g.name}, ${g.country}` });
    }
  }

  return [...byLabel.values()];
}

export async function GET(req: NextRequest) {
  try {
    const headerValidation = validateRequestHeaders(req);
    if (!headerValidation.valid) {
      return errorResponse(headerValidation.error || "Invalid request", 400);
    }

    const rl = rateLimit(`cities:${getClientIp(req)}`, Date.now(), RATE_LIMIT);
    if (!rl.ok) {
      return emptySuggestions(429, { "Retry-After": String(rl.retryAfterSec) });
    }

    const parsed = CitySchema.safeParse(req.nextUrl.searchParams.get("q") ?? "");
    if (!parsed.success) {
      return emptySuggestions(400);
    }
    const query = parsed.data;

    const injectionCheck = detectInjectionPatterns(query);
    if (!injectionCheck.safe) {
      console.warn(`Injection attempt in city search: ${injectionCheck.reason}`);
      return emptySuggestions(400);
    }

    const apiKey = process.env.OPENWEATHER_API_KEY;
    if (!apiKey) {
      return emptySuggestions(500);
    }

    const items = await fetchGeoItems(query, apiKey);
    return successResponse({ suggestions: toSuggestions(items) });
  } catch (e) {
    console.error("cities_failed", e instanceof Error ? e.message : "");
    return emptySuggestions(502);
  }
}
