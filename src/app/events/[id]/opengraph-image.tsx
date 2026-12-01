import { ImageResponse } from "next/og";
import { getPublicEvent } from "@/lib/events";
import { formatEventWhen } from "@/lib/event-format";

// The link-preview card shown when an event link is pasted into iMessage, Facebook,
// Slack, etc. Generated from the event itself so it's always current.
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Creator Space Fort Wayne event";
export const dynamic = "force-dynamic";

export default async function EventOgImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = await getPublicEvent(id);

  const title = (event?.title ?? "Creator Space Fort Wayne").toUpperCase();
  const when = event ? formatEventWhen(event.date) : "Free monthly meetups for Fort Wayne creators";
  const where = event?.location ?? "";
  const fontSize = title.length > 38 ? 76 : title.length > 22 ? 96 : 118;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#fa9277",
          color: "#0a0a0a",
          padding: "64px 72px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 28, letterSpacing: 8, opacity: 0.7 }}>
          CREATOR SPACE FORT WAYNE
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize, fontWeight: 700, lineHeight: 1.02, letterSpacing: -2 }}>
            {title}
          </div>
          <div style={{ display: "flex", marginTop: 36, fontSize: 40, fontWeight: 700 }}>{when}</div>
          {where ? (
            <div style={{ display: "flex", marginTop: 10, fontSize: 30, opacity: 0.7 }}>{where}</div>
          ) : null}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28 }}>
          <div style={{ display: "flex", fontWeight: 700 }}>FREE · RSVP TO SAVE YOUR SPOT</div>
          <div style={{ display: "flex", opacity: 0.7 }}>creatorspacefw.com</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
