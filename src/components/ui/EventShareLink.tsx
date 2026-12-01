"use client";

import { useEffect, useRef, useState } from "react";

// Same fallback the email templates use (src/lib/email.ts), so every link we hand out is canonical.
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://creatorspacefw.com").replace(/\/+$/, "");

// Lands on the homepage's "Next Event" scene, where the RSVP button lives.
const RSVP_URL = `${SITE_URL}/#scene-event`;
const RSVP_URL_LABEL = RSVP_URL.replace(/^https?:\/\//, "");

// Fort Wayne time, so a pasted message reads the same no matter where the sender is.
const EVENT_TIME_ZONE = "America/Indiana/Indianapolis";

interface EventShareLinkProps {
  eventTitle: string;
  eventDate: string;
  venue: string | null;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Permission denied or insecure context — fall through to the legacy path.
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function buildShareText({ eventTitle, eventDate, venue }: EventShareLinkProps) {
  const when = new Date(eventDate).toLocaleString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: EVENT_TIME_ZONE,
  });
  return `${eventTitle} — ${when}${venue ? ` at ${venue}` : ""}. Free to attend, RSVP here:`;
}

export default function EventShareLink(props: EventShareLinkProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const [canShare, setCanShare] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
    return () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    };
  }, []);

  async function handleCopy() {
    const ok = await copyText(RSVP_URL);
    setStatus(ok ? "copied" : "failed");
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setStatus("idle"), 2500);
  }

  async function handleShare() {
    try {
      await navigator.share({
        title: props.eventTitle,
        text: buildShareText(props),
        url: RSVP_URL,
      });
    } catch {
      // The share sheet was dismissed — nothing to do.
    }
  }

  const buttonClass =
    "rounded-full border-2 border-[var(--color-black)] px-6 py-3 font-[family-name:var(--font-display)] text-base text-[var(--color-black)] transition-all duration-300 hover:bg-[var(--color-black)] hover:text-[var(--color-coral)]";

  return (
    <div className="event-reveal mt-8 flex flex-col items-center gap-3">
      <p className="font-[family-name:var(--font-mono)] text-xs uppercase tracking-[0.2em] text-[var(--color-black)]/50">
        Share the RSVP link
      </p>

      <div className="flex w-full max-w-xl flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-center">
        <a
          href={RSVP_URL}
          title={RSVP_URL}
          className="min-w-0 truncate rounded-full border-2 border-[var(--color-black)]/30 px-5 py-3 text-center font-[family-name:var(--font-mono)] text-sm text-[var(--color-black)]/70 transition-colors hover:border-[var(--color-black)] hover:text-[var(--color-black)]"
        >
          {RSVP_URL_LABEL}
        </a>

        <div className="flex items-center justify-center gap-2">
          <button type="button" onClick={handleCopy} className={buttonClass}>
            {status === "copied" ? "COPIED ✓" : "COPY LINK"}
          </button>
          {canShare && (
            <button type="button" onClick={handleShare} className={buttonClass}>
              SHARE
            </button>
          )}
        </div>
      </div>

      <p
        role="status"
        aria-live="polite"
        className="min-h-4 font-[family-name:var(--font-mono)] text-xs text-[var(--color-black)]/60"
      >
        {status === "copied" && "Link copied — paste it anywhere."}
        {status === "failed" && "Couldn't copy automatically — press and hold the link to copy it."}
      </p>
    </div>
  );
}
