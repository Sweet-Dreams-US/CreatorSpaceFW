// Creator Space events happen in Fort Wayne, so dates are always written in Fort Wayne
// time — in emails, link previews and share text — no matter where they're generated.
export const EVENT_TIME_ZONE = "America/Indiana/Indianapolis";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://creatorspacefw.com").replace(/\/+$/, "");

/** The public, shareable page for an event (RSVP, details, link preview). */
export function eventPath(eventId: string): string {
  return `/events/${eventId}`;
}

export function eventUrl(eventId: string): string {
  return `${SITE_URL}${eventPath(eventId)}`;
}

/** e.g. "Friday, December 11 at 6:00 PM" */
export function formatEventWhen(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: EVENT_TIME_ZONE,
  });
}

/** e.g. { day: "Friday, December 11", time: "6:00 PM" } */
export function formatEventParts(iso: string): { day: string; time: string } {
  const date = new Date(iso);
  return {
    day: date.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      timeZone: EVENT_TIME_ZONE,
    }),
    time: date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: EVENT_TIME_ZONE,
    }),
  };
}
