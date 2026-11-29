"use client";
import RotatingText from "@/components/RotatingText";
import { useReducedMotion } from "@/lib/useReducedMotion";

const PHRASES = ["Breathe safer.", "Cut emissions.", "Clean your air.", "Protect your family."];

/** Page heading with rotating tagline. The animated copy is decorative; the real h1 is sr-only. */
export default function Hero() {
  const reduced = useReducedMotion();

  return (
    <>
      <h1 className="sr-only">Smog Shield AI: breathe safer this winter</h1>
      <div
        aria-hidden="true"
        className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-4xl font-bold sm:text-5xl"
      >
        <span>Winter smog?</span>
        {reduced ? (
          <span>{PHRASES[0]}</span>
        ) : (
          <RotatingText
            texts={PHRASES}
            effect="slide"
            direction="up"
            highlight
            highlightColor="#a855f7"
            staggerFrom="last"
            staggerDuration={0.025}
            splitLevelClassName="overflow-hidden pb-0.5 sm:pb-1 md:pb-1"
            rotationInterval={2200}
            splitBy="characters"
            blur={0}
            auto
            loop
            pauseOnHover={false}
          />
        )}
      </div>
      <p className="mb-8 max-w-2xl text-neutral-200">
        Get a personalised plan of low-emission routines, indoor air hacks and sustainable swaps,
        based on live air quality in your city.
      </p>
    </>
  );
}
