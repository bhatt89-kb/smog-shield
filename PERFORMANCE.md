# Performance notes

What the app does to stay fast, and how to measure it.

## What is in place

| Area                 | What we do                                                                                                                    | Where                               |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Code splitting       | `ThoughtLine` and `StatsLedger` are loaded on demand with `next/dynamic` (`ssr: false`), so they are not in the first bundle. | `src/app/page.tsx`                  |
| Fonts                | The Devanagari font sets `preload: false`, so it is only fetched when Hindi text is shown.                                    | `src/app/layout.tsx`                |
| Package imports      | `optimizePackageImports` is enabled for `@hugeicons/react` and `motion`.                                                      | `next.config.ts`                    |
| Decorative animation | The light-ray background is skipped for reduced-motion users and screens narrower than 768px.                                 | `src/components/BackgroundRays.tsx` |
| Advice cache         | Identical requests reuse the last real result for 10 minutes. Fallback answers are never cached.                              | `src/lib/adviceCache.ts`            |
| City autocomplete    | Geocoding responses are revalidated hourly (`next: { revalidate: 3600 }`) with a 4 second upstream timeout.                   | `src/app/api/cities/route.ts`       |
| Request timing       | `mark` and `measure` wrap the User Timing API to time the advice request. They do nothing where the API is unavailable.       | `src/lib/performance.ts`            |

## Measuring

Lighthouse CI is configured in `.lighthouserc.json` (desktop preset, 3 runs). Build first, then run the audit:

```bash
npm run build
npm run lighthouse
```

Budgets asserted by the config:

- Performance ≥ 0.85, Best Practices ≥ 0.90, SEO ≥ 0.85 (warnings)
- Accessibility ≥ 0.95 (error)
- First Contentful Paint < 2.0s, Largest Contentful Paint < 2.5s, Cumulative Layout Shift < 0.1, Total Blocking Time < 300ms (warnings)

## Known limits

- The advice cache and the rate limiter are in-memory, so each server instance has its own copy. A shared store such as Redis would be needed for consistent behaviour across instances.
- Advice generation depends on an external AI call and can take several seconds. The UI shows progress while it runs, and `maxDuration` is set to 30 seconds on the route.