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

// How far ahead of UTC a time zone is at a given moment (negative for Fort Wayne).
function zoneOffsetMs(utcMs: number, timeZone: string): number {
  const p: Record<string, number> = {};
  for (const part of new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(new Date(utcMs))) {
    if (part.type !== "literal") p[part.type] = Number(part.value);
  }
  const wallAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return wallAsUtc - Math.floor(utcMs / 1000) * 1000;
}

/**
 * An event's date as a Fort Wayne wall-clock value for a <input type="datetime-local">,
 * e.g. "2026-12-11T18:00". Using the raw ISO string here would show the UTC time instead.
 */
export function toEventInputValue(iso: string): string {
  const parts: Record<string, string> = {};
  for (const part of new Intl.DateTimeFormat("en-US", {
    timeZone: EVENT_TIME_ZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(iso))) {
    if (part.type !== "literal") parts[part.type] = part.value;
  }
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

/**
 * The reverse: a datetime-local value typed as Fort Wayne time becomes the exact moment
 * (ISO string) to store, whatever time zone the admin's browser is in. Returns null if the
 * value isn't a valid date.
 */
export function fromEventInputValue(value: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!m) return null;
  const [year, month, day, hour, minute] = m.slice(1).map(Number);
  const wallAsUtc = Date.UTC(year, month - 1, day, hour, minute);
  // The offset depends on the answer (daylight saving), so settle it in two passes.
  let utc = wallAsUtc - zoneOffsetMs(wallAsUtc, EVENT_TIME_ZONE);
  utc = wallAsUtc - zoneOffsetMs(utc, EVENT_TIME_ZONE);
  const date = new Date(utc);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** e.g. { date: "DECEMBER 11TH", time: "6:00 PM" }, the big banner on the homepage. */
export function formatEventBanner(iso: string): { date: string; time: string } {
  const date = new Date(iso);
  let month = "";
  let day = 0;
  for (const part of new Intl.DateTimeFormat("en-US", {
    timeZone: EVENT_TIME_ZONE,
    month: "long",
    day: "numeric",
  }).formatToParts(date)) {
    if (part.type === "month") month = part.value;
    if (part.type === "day") day = Number(part.value);
  }
  const suffix = day === 1 || day === 21 || day === 31 ? "ST" : day === 2 || day === 22 ? "ND" : day === 3 || day === 23 ? "RD" : "TH";
  return {
    date: `${month.toUpperCase()} ${day}${suffix}`,
    time: date
      .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: EVENT_TIME_ZONE })
      .toUpperCase(),
  };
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
