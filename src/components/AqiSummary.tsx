import GlowCard from "@/components/GlowCard";
import type { AdviceResult } from "@/lib/useAdvice";
import type { Aqi } from "@/lib/schemas";

// Indexed by OpenWeather AQI (1 = good ... 5 = very poor); index 0 is unused.
const AQI_LABEL = ["", "Good", "Fair", "Moderate", "Poor", "Very poor"];
const AQI_BORDER = [
  "",
  "border-emerald-400",
  "border-lime-300",
  "border-amber-300",
  "border-orange-400",
  "border-red-400",
];

const placeName = (a: Aqi) => [a.city, a.state, a.country].filter(Boolean).join(", ");

/** Headline card: air-quality level for the city, plus the health alert and summary. */
export default function AqiSummary({ result }: { result: AdviceResult }) {
  const { aqi, advice, fallback } = result;

  return (
    <GlowCard>
      <section
        aria-labelledby="aqi-h"
        className={`border-l-4 pl-4 ${fallback ? "border-neutral-400" : AQI_BORDER[aqi.aqiIndex]}`}
      >
        {fallback ? (
          <>
            <h2 id="aqi-h" className="text-xl font-semibold">
              {aqi.city}: general guidance
            </h2>
            <p className="mt-1">
              Live air data and AI advice are unavailable right now, so these are general tips.
            </p>
          </>
        ) : (
          <>
            <h2 id="aqi-h" className="text-xl font-semibold">
              {placeName(aqi)}: air quality {AQI_LABEL[aqi.aqiIndex]}
            </h2>
            <p className="mt-1 text-sm text-neutral-300">
              Not the right place? Add a country code, like &quot;Dehradun, IN&quot;.
            </p>
          </>
        )}
        <p className="mt-4 font-medium">{advice.healthAlert}</p>
        <p className="mt-2 text-neutral-200">{advice.summary}</p>
      </section>
    </GlowCard>
  );
}
