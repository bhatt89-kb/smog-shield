/**
 * Thin wrappers around the User Timing API for measuring custom durations.
 * Both functions are safe to call anywhere: they do nothing when the API is unavailable
 * (server rendering, older browsers) and never throw.
 *
 * @module performance
 */

/**
 * Records a named timestamp to measure from later.
 *
 * @param name - Mark name
 */
export function mark(name: string): void {
  if (typeof performance !== "undefined" && performance.mark) {
    performance.mark(name);
  }
}

/**
 * Measures the time between a start mark and an optional end mark (defaults to now).
 *
 * @param name - Measurement name
 * @param startMark - Name of the mark created with {@link mark}
 * @param endMark - Optional end mark name
 * @returns Duration in milliseconds, or null if it could not be measured
 *
 * @example
 * mark("fetch-start");
 * await fetch("/api/data");
 * const ms = measure("fetch", "fetch-start");
 */
export function measure(name: string, startMark: string, endMark?: string): number | null {
  if (typeof performance === "undefined" || !performance.measure) return null;

  try {
    const entry = endMark
      ? performance.measure(name, startMark, endMark)
      : performance.measure(name, startMark);
    return entry.duration;
  } catch {
    // Missing mark or unsupported browser: timing is best-effort, so fail quietly
    return null;
  }
}
