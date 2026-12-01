import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import EventRsvpPanel from "@/components/events/EventRsvpPanel";
import { EventJsonLd } from "@/components/seo/JsonLd";
import { getPublicEvent } from "@/lib/events";
import { eventPath, eventUrl, formatEventParts, formatEventWhen } from "@/lib/event-format";

// Event details change (and spots fill up), so always render fresh.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const event = await getPublicEvent(id);
  if (!event) return { title: "Event not found", robots: { index: false, follow: false } };

  const description = `${formatEventWhen(event.date)}${event.location ? ` · ${event.location}` : ""}. Free to attend${
    event.max_capacity ? ` — ${event.max_capacity} spots, RSVP to reserve yours` : " — RSVP to save your spot"
  }.`;
  const ogTitle = `${event.title} | Creator Space Fort Wayne`;

  return {
    title: event.title,
    description,
    alternates: { canonical: eventPath(event.id) },
    openGraph: {
      title: ogTitle,
      description,
      url: eventPath(event.id),
      siteName: "Creator Space Fort Wayne",
      type: "website",
      locale: "en_US",
      // The preview image comes from ./opengraph-image.tsx.
    },
    twitter: { card: "summary_large_image", title: ogTitle, description },
  };
}

export default async function EventPage({ params }: Props) {
  const { id } = await params;
  const event = await getPublicEvent(id);
  if (!event) notFound();

  const { day, time } = formatEventParts(event.date);
  const ended = new Date(event.date).getTime() <= Date.now();

  return (
    <main className="min-h-screen bg-[var(--color-coral)] px-6 py-12">
      <EventJsonLd
        name={event.title}
        description={event.description}
        url={eventUrl(event.id)}
        startDate={event.date}
        locationName={event.location}
      />

      <div className="mx-auto max-w-3xl text-center">
        <Link
          href="/"
          className="inline-block font-[family-name:var(--font-mono)] text-xs text-[var(--color-black)]/60 transition-colors hover:text-[var(--color-black)]"
        >
          ← Back to Home
        </Link>

        <p className="mt-10 font-[family-name:var(--font-mono)] text-xs uppercase tracking-[0.3em] text-[var(--color-black)]/60">
          {ended ? "Past Event" : "Event"}
        </p>

        <h1 className="mt-4 font-[family-name:var(--font-display)] text-5xl uppercase text-[var(--color-black)] sm:text-7xl md:text-8xl">
          {event.title}
        </h1>

        <div className="mx-auto mt-4 h-px w-24 bg-[var(--color-black)]/20" />

        <div className="mt-6 space-y-2 font-[family-name:var(--font-mono)]">
          <p className="text-2xl text-[var(--color-black)] sm:text-4xl">{day}</p>
          <p className="text-xl text-[var(--color-black)]/70">{time}</p>
          {event.location && (
            <p className="text-lg uppercase text-[var(--color-black)]/50">{event.location}</p>
          )}
        </div>

        {event.description && (
          <p className="mx-auto mt-8 max-w-xl whitespace-pre-line font-[family-name:var(--font-mono)] text-sm leading-relaxed text-[var(--color-black)]/80">
            {event.description}
          </p>
        )}

        {ended ? (
          <div className="mt-10 font-[family-name:var(--font-mono)] text-sm text-[var(--color-black)]/70">
            <p>This event has ended.</p>
            <Link
              href="/"
              className="mt-3 inline-block underline decoration-dotted underline-offset-4 hover:text-[var(--color-black)]"
            >
              See what&apos;s next →
            </Link>
          </div>
        ) : (
          <EventRsvpPanel event={event} loginNext={eventPath(event.id)} />
        )}
      </div>
    </main>
  );
}
