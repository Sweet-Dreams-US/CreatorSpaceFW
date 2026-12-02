"use client";

import { useEffect, useRef, useState } from "react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import Link from "next/link";
import EventRsvpPanel from "@/components/events/EventRsvpPanel";
import { formatEventBanner } from "@/lib/event-format";

interface EventFromDB {
  id: string;
  title: string;
  date: string;
  location: string | null;
  facebook_url: string | null;
  max_capacity: number | null;
}

function formatEventFromDB(event: EventFromDB) {
  // Always Fort Wayne time, so a visitor in another time zone (or the server, which runs in
  // UTC) sees the same date and time as everyone else.
  const { date, time } = formatEventBanner(event.date);
  return {
    id: event.id,
    title: event.title.toUpperCase(),
    date,
    time,
    venue: (event.location || "TBD").toUpperCase(),
  };
}

// Seeded PRNG for deterministic rendering
function seededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807 + 0) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const _r = seededRandom(999);
const CONFETTI = Array.from({ length: 30 }, () => ({
  left: _r() * 100,
  top: _r() * 100,
  size: 2 + _r() * 4,
  color: ["#fa9277", "#9dfa77", "#77dffa", "#d377fa", "#ffece1"][
    Math.floor(_r() * 5)
  ],
  dur: 4 + _r() * 6,
  delay: _r() * 5,
  rotation: _r() * 360,
}));

export default function Scene4NextEvent({ dbEvent }: { dbEvent?: EventFromDB | null }) {
  // No upcoming event — render "stay tuned" empty state
  if (!dbEvent) {
    return (
      <section
        id="scene-event"
        className="relative flex min-h-[60vh] items-center justify-center overflow-hidden bg-[var(--color-coral)] py-20"
      >
        {/* Confetti backdrop (subtle) */}
        <div className="pointer-events-none absolute inset-0 opacity-30">
          {CONFETTI.map((c, i) => (
            <span
              key={i}
              className="absolute rounded-sm"
              style={{
                left: `${c.left}%`,
                top: `${c.top}%`,
                width: c.size,
                height: c.size,
                backgroundColor: c.color,
                transform: `rotate(${c.rotation}deg)`,
                opacity: 0.5,
              }}
            />
          ))}
        </div>

        <div className="relative z-10 mx-auto max-w-2xl px-6 text-center">
          <p className="font-[family-name:var(--font-mono)] text-xs uppercase tracking-[6px] text-[var(--color-black)]/70">
            That&apos;s a wrap
          </p>
          <h2 className="mt-4 font-[family-name:var(--font-display)] text-5xl leading-none tracking-tight text-[var(--color-black)] sm:text-7xl">
            EVENT&apos;S OVER
          </h2>
          <p className="mt-6 font-[family-name:var(--font-mono)] text-base text-[var(--color-black)]/80 sm:text-lg">
            Next event to be announced soon. Stay tuned.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/directory"
              className="rounded-full border-2 border-[var(--color-black)] px-6 py-3 font-[family-name:var(--font-mono)] text-xs font-semibold uppercase tracking-widest text-[var(--color-black)] transition-all hover:bg-[var(--color-black)] hover:text-[var(--color-coral)]"
            >
              Browse the Directory
            </Link>
            <Link
              href="/collaborate"
              className="rounded-full border-2 border-[var(--color-black)] px-6 py-3 font-[family-name:var(--font-mono)] text-xs font-semibold uppercase tracking-widest text-[var(--color-black)] transition-all hover:bg-[var(--color-black)] hover:text-[var(--color-coral)]"
            >
              Collaborate
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const event = formatEventFromDB(dbEvent);

  const sectionRef = useRef<HTMLDivElement>(null);
  const leftCurtain = useRef<HTMLDivElement>(null);
  const rightCurtain = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const spotlightRef = useRef<HTMLDivElement>(null);
  const [reelSpin, setReelSpin] = useState(false);

  useEffect(() => {
    if (!sectionRef.current) return;

    const ctx = gsap.context(() => {
      const master = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top 70%",
          toggleActions: "play none none none",
        },
      });

      master
        .to(
          leftCurtain.current,
          { x: "-105%", duration: 1.4, ease: "power3.inOut" },
          "-=0.3"
        )
        .to(
          rightCurtain.current,
          { x: "105%", duration: 1.4, ease: "power3.inOut" },
          "<"
        );

      // Content reveals with stagger
      master.from(
        ".event-reveal",
        {
          y: 40,
          opacity: 0,
          stagger: 0.1,
          duration: 0.7,
          ease: "power2.out",
        },
        "-=0.5"
      );
    }, sectionRef);

    // Spotlight follows cursor
    const onMove = (e: MouseEvent) => {
      if (!spotlightRef.current || !sectionRef.current) return;
      const rect = sectionRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      spotlightRef.current.style.background = `radial-gradient(circle 400px at ${x}px ${y}px, rgba(0,0,0,0.06), transparent 70%)`;
    };

    sectionRef.current.addEventListener("mousemove", onMove);
    const el = sectionRef.current;

    return () => {
      ctx.revert();
      el.removeEventListener("mousemove", onMove);
    };
  }, []);

  return (
    <section
      id="scene-event"
      ref={sectionRef}
      className="relative flex items-center justify-center overflow-hidden bg-[var(--color-coral)] py-16 sm:py-20"
    >
      {/* Spotlight overlay */}
      <div
        ref={spotlightRef}
        className="pointer-events-none absolute inset-0 transition-none"
      />

      {/* Curtains */}
      <div
        ref={leftCurtain}
        className="absolute inset-y-0 left-0 z-20 w-1/2 bg-[var(--color-coral)]"
      />
      <div
        ref={rightCurtain}
        className="absolute inset-y-0 right-0 z-20 w-1/2 bg-[var(--color-coral)]"
      />

      {/* Content behind curtains */}
      {/* w-full + min-w-0: as a flex item this block otherwise refuses to be narrower than its
          widest unbreakable line (the share link), which pushed everything off a phone screen. */}
      <div ref={contentRef} className="relative z-10 w-full min-w-0 px-6 text-center">
        <p className="event-reveal font-[family-name:var(--font-mono)] text-xs uppercase tracking-[0.3em] text-[var(--color-black)]/60">
          Next Event
        </p>

        <h2 className="event-reveal mt-4 break-words font-[family-name:var(--font-display)] text-5xl text-[var(--color-black)] min-[400px]:text-6xl sm:text-8xl md:text-9xl">
          {event.title}
        </h2>

        <div className="event-reveal mx-auto mt-4 h-px w-24 bg-[var(--color-black)]/20" />

        <div className="mt-6 space-y-2 font-[family-name:var(--font-mono)]">
          <p className="event-reveal text-3xl text-[var(--color-black)] sm:text-4xl">
            {event.date}
          </p>
          <p className="event-reveal text-xl text-[var(--color-black)]/70">
            {event.time}
          </p>
          <p
            className="event-reveal cursor-pointer break-words text-lg text-[var(--color-black)]/50 transition-colors hover:text-[var(--color-black)]"
            onMouseEnter={() => setReelSpin(true)}
            onMouseLeave={() => setReelSpin(false)}
          >
            {event.venue}{" "}
            <span
              className="inline-block transition-transform duration-700"
              style={{ transform: reelSpin ? "rotate(720deg)" : "rotate(0)" }}
            >
              🎬
            </span>
          </p>
        </div>

        <EventRsvpPanel event={dbEvent} loginNext="/#scene-event" />
      </div>
    </section>
  );
}
