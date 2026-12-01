"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { gsap } from "@/lib/gsap";
import { useAuth } from "@/components/providers/AuthProvider";
import { rsvpToEvent, cancelRsvp, checkRsvp, getWaitlistPosition } from "@/app/actions/rsvp";
import { getEventAttendeesPublic, getEventConfirmedCount } from "@/app/actions/events";
import { authHref } from "@/lib/safe-next";
import EventShareLink from "@/components/ui/EventShareLink";

export interface RsvpEvent {
  id: string;
  title: string;
  date: string;
  location: string | null;
  facebook_url: string | null;
  max_capacity: number | null;
}

interface Attendee {
  id: string;
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
  slug: string | null;
}

/**
 * Everything someone does with an event's spot: RSVP, see the waitlist position, cancel,
 * share the link, and see who's going. Styled for the coral event background and shared by
 * the homepage "Next Event" scene and the standalone /events/[id] page.
 *
 * `loginNext` is where signed-out visitors return to after logging in or signing up.
 */
export default function EventRsvpPanel({ event, loginNext }: { event: RsvpEvent; loginNext: string }) {
  const [rsvpState, setRsvpState] = useState<
    "idle" | "loading" | "done" | "already" | "waitlisted"
  >("idle");
  const [attendees, setAttendees] = useState<Attendee[]>([]);
  const [rsvpCount, setRsvpCount] = useState(0);
  const [confirmedCount, setConfirmedCount] = useState(0);
  const [waitlistPosition, setWaitlistPosition] = useState(0);
  const [rsvpStatus, setRsvpStatus] = useState<string | null>(null);
  const [cancelState, setCancelState] = useState<"idle" | "confirming" | "cancelling">("idle");
  const [cancelMessage, setCancelMessage] = useState("");
  const maxCapacity = event.max_capacity;
  const { user, loading: authLoading } = useAuth();

  const refreshAttendees = useCallback(() => {
    getEventAttendeesPublic(event.id).then((data) => {
      setAttendees(data);
      setRsvpCount(data.length);
    });
    getEventConfirmedCount(event.id).then(setConfirmedCount);
  }, [event.id]);

  // Load attendees and check RSVP status
  useEffect(() => {
    refreshAttendees();
    if (!user) return;
    checkRsvp(user.id, event.id).then(async ({ hasRsvpd, waitlisted, status }) => {
      setRsvpStatus(status);
      if (waitlisted) {
        setRsvpState("waitlisted");
        const { position } = await getWaitlistPosition(user.id, event.id);
        setWaitlistPosition(position);
      } else if (hasRsvpd) {
        setRsvpState("already");
      }
    });
  }, [user, event.id, refreshAttendees]);

  const handleRsvp = useCallback(async () => {
    if (!user) {
      window.location.href = authHref("login", loginNext);
      return;
    }

    setRsvpState("loading");
    setCancelMessage("");
    const result = await rsvpToEvent(user.id, event.id);

    if (result.success) {
      setRsvpStatus(result.status ?? null);
      if (result.waitlisted) {
        setRsvpState("waitlisted");
        const { position } = await getWaitlistPosition(user.id, event.id);
        setWaitlistPosition(position);
      } else {
        setRsvpState(result.alreadyRsvpd ? "already" : "done");
      }
      refreshAttendees();
    } else {
      setRsvpState("idle");
    }
  }, [user, event.id, loginNext, refreshAttendees]);

  const handleCancel = useCallback(async () => {
    const wasWaitlisted = rsvpState === "waitlisted";
    setCancelState("cancelling");
    setCancelMessage("");

    const result = await cancelRsvp(event.id);

    if (result.success) {
      setRsvpState("idle");
      setRsvpStatus(null);
      setWaitlistPosition(0);
      setCancelMessage(
        wasWaitlisted
          ? "You've left the waitlist."
          : "Your RSVP is cancelled and your spot has been released. You can RSVP again any time while spots last."
      );
      refreshAttendees();
    } else {
      setCancelMessage(result.error);
    }
    setCancelState("idle");
  }, [event.id, rsvpState, refreshAttendees]);

  const handleNeonHover = (e: React.MouseEvent<HTMLButtonElement>) => {
    const btn = e.currentTarget;
    gsap
      .timeline()
      .to(btn, { opacity: 0.3, duration: 0.05 })
      .to(btn, { opacity: 1, duration: 0.05 })
      .to(btn, { opacity: 0.4, duration: 0.04 })
      .to(btn, { opacity: 1, duration: 0.06 });
  };

  const rsvpLabel = () => {
    if (authLoading) return "RSVP →";
    if (rsvpState === "loading") return "SAVING...";
    if (rsvpState === "waitlisted") return waitlistPosition > 0 ? `WAITLISTED (#${waitlistPosition})` : "WAITLISTED";
    if (rsvpState === "done" || rsvpState === "already") return "YOU'RE IN ✓";
    if (!user) return "SIGN IN TO RSVP →";
    return "RSVP →";
  };

  const rsvpDisabled =
    rsvpState === "done" || rsvpState === "already" || rsvpState === "loading" || rsvpState === "waitlisted";

  // Cancelling is offered to anyone holding a spot or a waitlist place — except once
  // they've been checked in (or marked a no-show), when it's too late to release it.
  const isWaitlisted = rsvpState === "waitlisted";
  const canCancel =
    (rsvpState === "done" || rsvpState === "already" || isWaitlisted) &&
    rsvpStatus !== "checked_in" &&
    rsvpStatus !== "no_show";

  return (
    <>
      <div className="event-reveal mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
        <button
          onClick={handleRsvp}
          disabled={rsvpDisabled}
          onMouseEnter={!rsvpDisabled ? handleNeonHover : undefined}
          className={`rounded-full border-2 px-14 py-5 font-[family-name:var(--font-display)] text-xl transition-all duration-500 ${
            rsvpDisabled
              ? "border-[var(--color-black)] text-[var(--color-black)]"
              : "border-[var(--color-black)] text-[var(--color-black)] hover:bg-[var(--color-black)] hover:text-[var(--color-coral)]"
          }`}
        >
          {rsvpLabel()}
        </button>
        {event.facebook_url && (
          <a
            href={event.facebook_url}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full border-2 border-[var(--color-black)]/40 px-10 py-5 font-[family-name:var(--font-display)] text-lg text-[var(--color-black)]/70 transition-all duration-500 hover:border-[var(--color-black)] hover:text-[var(--color-black)]"
          >
            FB EVENT →
          </a>
        )}
      </div>

      {/* Cancel RSVP — frees the spot (and promotes the next person on the waitlist) */}
      {canCancel && (
        <div className="mt-5 font-[family-name:var(--font-mono)] text-xs text-[var(--color-black)]/70">
          {cancelState === "idle" ? (
            <button
              type="button"
              onClick={() => {
                setCancelMessage("");
                setCancelState("confirming");
              }}
              className="underline decoration-dotted underline-offset-4 transition-colors hover:text-[var(--color-black)]"
            >
              {isWaitlisted ? "Leave the waitlist" : "Can't make it? Cancel your RSVP"}
            </button>
          ) : (
            <div className="mx-auto flex max-w-md flex-col items-center gap-3">
              <p>
                {isWaitlisted
                  ? "Leave the waitlist?"
                  : maxCapacity
                    ? "Cancel your RSVP? Your spot goes to the next person in line and may not be available again."
                    : "Cancel your RSVP?"}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={cancelState === "cancelling"}
                  className="rounded-full border-2 border-[var(--color-black)] bg-[var(--color-black)] px-5 py-2 font-[family-name:var(--font-display)] text-sm text-[var(--color-coral)] transition-all duration-300 hover:bg-transparent hover:text-[var(--color-black)] disabled:opacity-60"
                >
                  {cancelState === "cancelling" ? "CANCELLING..." : isWaitlisted ? "YES, LEAVE" : "YES, CANCEL"}
                </button>
                <button
                  type="button"
                  onClick={() => setCancelState("idle")}
                  disabled={cancelState === "cancelling"}
                  className="rounded-full border-2 border-[var(--color-black)]/40 px-5 py-2 font-[family-name:var(--font-display)] text-sm text-[var(--color-black)]/70 transition-all duration-300 hover:border-[var(--color-black)] hover:text-[var(--color-black)] disabled:opacity-60"
                >
                  {isWaitlisted ? "STAY ON WAITLIST" : "KEEP MY SPOT"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {cancelMessage && (
        <p
          role="status"
          aria-live="polite"
          className="mx-auto mt-4 max-w-md font-[family-name:var(--font-mono)] text-xs text-[var(--color-black)]/70"
        >
          {cancelMessage}
        </p>
      )}

      <p className="event-reveal mt-4 font-[family-name:var(--font-mono)] text-sm font-bold uppercase tracking-widest text-[var(--color-black)]/60">
        Free Admission
      </p>

      {/* Shareable RSVP link — copy it or click it */}
      <EventShareLink
        eventId={event.id}
        eventTitle={event.title}
        eventDate={event.date}
        venue={event.location}
      />

      {/* Attending Creators */}
      {rsvpCount > 0 && (
        <div className="event-reveal mt-8">
          <p className="mb-3 font-[family-name:var(--font-mono)] text-xs uppercase tracking-[0.2em] text-[var(--color-black)]/50">
            {maxCapacity
              ? `${confirmedCount} / ${maxCapacity} Spots`
              : `${rsvpCount} Creator${rsvpCount !== 1 ? "s" : ""} Going`}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-1">
            {attendees.slice(0, 20).map((attendee, i) => (
              <Link
                key={attendee.id}
                href={attendee.slug ? `/directory/${attendee.slug}` : "#"}
                title={`${attendee.first_name || ""} ${attendee.last_name || ""}`.trim()}
                className="group relative"
                style={{ zIndex: 20 - i }}
              >
                {attendee.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={attendee.avatar_url}
                    alt={`${attendee.first_name || "Creator"}`}
                    className="h-10 w-10 rounded-full border-2 border-[var(--color-coral)] object-cover transition-transform group-hover:scale-125 group-hover:z-30"
                  />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--color-coral)] bg-[var(--color-black)] font-[family-name:var(--font-mono)] text-xs font-bold text-[var(--color-coral)] transition-transform group-hover:scale-125 group-hover:z-30">
                    {(attendee.first_name?.[0] || "?").toUpperCase()}
                  </div>
                )}
              </Link>
            ))}
            {rsvpCount > 20 && (
              <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--color-black)]/30 bg-[var(--color-black)]/20 font-[family-name:var(--font-mono)] text-xs font-bold text-[var(--color-black)]">
                +{rsvpCount - 20}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
