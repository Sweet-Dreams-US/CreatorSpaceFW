"use client";

import { useEffect, useRef, useState } from "react";
import { eventUrl, formatEventWhen } from "@/lib/event-format";

interface EventShareLinkProps {
  eventId: string;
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
  return `${eventTitle} — ${formatEventWhen(eventDate)}${venue ? ` at ${venue}` : ""}. Free to attend, RSVP here:`;
}

export default function EventShareLink(props: EventShareLinkProps) {
  // The event's own page: shows the details and RSVP button, and unfurls with a proper
  // title/date/image preview when pasted into a message or social post.
  const rsvpUrl = eventUrl(props.eventId);
  const rsvpUrlLabel = rsvpUrl.replace(/^https?:\/\//, "");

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
    const ok = await copyText(rsvpUrl);
    setStatus(ok ? "copied" : "failed");
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setStatus("idle"), 2500);
  }

  async function handleShare() {
    try {
      await navigator.share({
        title: props.eventTitle,
        text: buildShareText(props),
        url: rsvpUrl,
      });
    } catch {
      // The share sheet was dismissed — nothing to do.
    }
  }

  const buttonClass =
    "whitespace-nowrap rounded-full border-2 border-[var(--color-black)] px-6 py-3 font-[family-name:var(--font-display)] text-base text-[var(--color-black)] transition-all duration-300 hover:bg-[var(--color-black)] hover:text-[var(--color-coral)]";

  return (
    <div className="event-reveal mt-8 flex flex-col items-center gap-3">
      <p className="font-[family-name:var(--font-mono)] text-xs uppercase tracking-[0.2em] text-[var(--color-black)]/50">
        Share the RSVP link
      </p>

      <div className="flex w-full max-w-xl flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-center">
        <a
          href={rsvpUrl}
          title={rsvpUrl}
          className="min-w-0 truncate rounded-full border-2 border-[var(--color-black)]/30 px-5 py-3 text-center font-[family-name:var(--font-mono)] text-xs text-[var(--color-black)]/70 transition-colors hover:border-[var(--color-black)] hover:text-[var(--color-black)] sm:text-sm"
        >
          {rsvpUrlLabel}
        </a>

        <div className="flex shrink-0 items-center justify-center gap-2">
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
