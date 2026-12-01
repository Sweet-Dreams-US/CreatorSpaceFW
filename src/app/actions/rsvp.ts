"use server";

import { getSupabaseAdmin } from "@/lib/supabase-server";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { isAdmin } from "@/lib/admin";
import { sendWaitlistPromotionEmail } from "@/lib/email";

export async function rsvpToEvent(_userId: string, eventId: string) {
  // Verify auth server-side — ignore the passed userId
  const authClient = await createServerSupabaseClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) return { success: false, error: "Not authenticated", waitlisted: false, status: null };
  const userId = user.id;

  const supabase = getSupabaseAdmin();

  // Check if already RSVP'd
  const { data: existing } = await supabase
    .from("rsvps")
    .select("id, status")
    .eq("user_id", userId)
    .eq("event_id", eventId)
    .limit(1);

  if (existing && existing.length > 0) {
    return {
      success: true,
      alreadyRsvpd: true,
      waitlisted: existing[0].status === "waitlisted",
      status: existing[0].status,
    };
  }

  // Check capacity: get event max_capacity and current confirmed count
  const { data: event } = await supabase
    .from("events")
    .select("max_capacity")
    .eq("id", eventId)
    .single();

  let status: "confirmed" | "waitlisted" = "confirmed";

  if (event?.max_capacity) {
    const { count } = await supabase
      .from("rsvps")
      .select("*", { count: "exact", head: true })
      .eq("event_id", eventId)
      .eq("status", "confirmed");

    if ((count ?? 0) >= event.max_capacity) {
      status = "waitlisted";
    }
  }

  const { error } = await supabase.from("rsvps").insert({
    user_id: userId,
    event_id: eventId,
    status,
  });

  if (error) {
    console.error("RSVP error:", error);
    return { success: false, error: error.message, waitlisted: false, status: null };
  }

  // Award points (only for confirmed, not waitlisted)
  if (status === "confirmed") {
    try {
      const { awardPoints } = await import("./points");
      const { data: creator } = await supabase
        .from("creators")
        .select("id")
        .eq("auth_id", userId)
        .single();
      if (creator) {
        // RSVPs can now be cancelled (the row is deleted), so tag the award with the
        // event and skip it if this creator already earned it — otherwise
        // RSVP → cancel → RSVP would pay out again each time.
        const { count: alreadyAwarded } = await supabase
          .from("creator_points")
          .select("*", { count: "exact", head: true })
          .eq("creator_id", creator.id)
          .eq("action_type", "rsvp")
          .eq("reference_id", eventId);
        if (!alreadyAwarded) await awardPoints(creator.id, "rsvp", eventId);
      }
    } catch {
      /* silent */
    }
  }

  return { success: true, alreadyRsvpd: false, waitlisted: status === "waitlisted", status };
}

export async function cancelRsvp(eventId: string) {
  // Verify auth server-side — a user can only ever cancel their own RSVP
  const authClient = await createServerSupabaseClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) return { success: false as const, error: "Please sign in to manage your RSVP." };

  const supabase = getSupabaseAdmin();

  const { data: rsvp } = await supabase
    .from("rsvps")
    .select("id, status")
    .eq("user_id", user.id)
    .eq("event_id", eventId)
    .maybeSingle();

  // Nothing to cancel (already cancelled in another tab, etc.) — treat as done.
  if (!rsvp) return { success: true as const, cancelled: false, promoted: 0 };

  if (rsvp.status === "checked_in" || rsvp.status === "no_show") {
    return { success: false as const, error: "This RSVP can no longer be cancelled." };
  }

  const { error } = await supabase
    .from("rsvps")
    .delete()
    .eq("id", rsvp.id)
    .eq("user_id", user.id);

  if (error) {
    console.error("Cancel RSVP error:", error);
    return { success: false as const, error: "Couldn't cancel your RSVP. Please try again." };
  }

  // A confirmed spot just opened up — give it to the next person on the waitlist and tell them.
  let promoted = 0;
  if (rsvp.status === "confirmed") {
    try {
      const result = await promoteWaitlistedSpots(eventId);
      promoted = result.promoted;
      await notifyPromoted(eventId, result.promotedUserIds);
    } catch (err) {
      // The cancellation itself succeeded; an admin can still promote manually.
      console.error("Waitlist promotion after cancel failed:", err);
    }
  }

  return { success: true as const, cancelled: true, promoted };
}

export async function checkRsvp(_userId: string, eventId: string) {
  // Verify auth server-side — ignore client-passed userId
  const authClient = await createServerSupabaseClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) return { hasRsvpd: false, status: null, waitlisted: false };

  const { data } = await getSupabaseAdmin()
    .from("rsvps")
    .select("id, status")
    .eq("user_id", user.id)
    .eq("event_id", eventId)
    .limit(1);

  return {
    hasRsvpd: !!(data && data.length > 0),
    status: data?.[0]?.status ?? null,
    waitlisted: data?.[0]?.status === "waitlisted",
  };
}

export async function checkInToEvent(userId: string, eventId: string) {
  // Admin-only action
  const authClient = await createServerSupabaseClient();
  const { data: { user: adminUser } } = await authClient.auth.getUser();
  if (!adminUser || !isAdmin(adminUser.email)) return { success: false, error: "Not authorized" };

  const supabase = getSupabaseAdmin();

  // Get the RSVP
  const { data: rsvp } = await supabase
    .from("rsvps")
    .select("id, status")
    .eq("user_id", userId)
    .eq("event_id", eventId)
    .single();

  if (!rsvp) {
    return { success: false, error: "No RSVP found" };
  }

  if (rsvp.status === "checked_in") {
    return { success: true, alreadyCheckedIn: true };
  }

  const { error } = await supabase
    .from("rsvps")
    .update({
      status: "checked_in",
      checked_in_at: new Date().toISOString(),
    })
    .eq("id", rsvp.id);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, alreadyCheckedIn: false };
}

export async function getWaitlistPosition(userId: string, eventId: string) {
  const supabase = getSupabaseAdmin();

  // Get the user's waitlisted RSVP
  const { data: myRsvp } = await supabase
    .from("rsvps")
    .select("id, created_at")
    .eq("user_id", userId)
    .eq("event_id", eventId)
    .eq("status", "waitlisted")
    .single();

  if (!myRsvp) return { position: 0 };

  // Count how many waitlisted RSVPs were created before this one
  const { count } = await supabase
    .from("rsvps")
    .select("*", { count: "exact", head: true })
    .eq("event_id", eventId)
    .eq("status", "waitlisted")
    .lt("created_at", myRsvp.created_at);

  return { position: (count ?? 0) + 1 };
}

export async function markNoShow(eventId: string) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdmin(user.email)) {
    return { error: "Not authorized." };
  }

  // Set all confirmed (not checked_in) RSVPs to no_show
  const { error, count } = await getSupabaseAdmin()
    .from("rsvps")
    .update({ status: "no_show" })
    .eq("event_id", eventId)
    .eq("status", "confirmed");

  if (error) {
    return { error: error.message };
  }

  return { success: true, markedCount: count ?? 0 };
}

export async function promoteFromWaitlist(eventId: string) {
  // Admin-only action
  const authClient = await createServerSupabaseClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user || !isAdmin(user.email)) return { promoted: 0 };

  const { promoted, promotedUserIds } = await promoteWaitlistedSpots(eventId);
  await notifyPromoted(eventId, promotedUserIds);
  return { promoted };
}

// Emails people who were just moved off the waitlist. Best-effort: never throws, so a mail
// problem can't undo or block the promotion itself. Sent regardless of the "event
// announcements" opt-out because it's a direct answer to a spot they asked for.
async function notifyPromoted(eventId: string, userIds: string[]) {
  if (userIds.length === 0) return;
  try {
    const supabase = getSupabaseAdmin();
    const [{ data: event }, { data: creators }] = await Promise.all([
      supabase.from("events").select("id, title, date, location").eq("id", eventId).single(),
      supabase.from("creators").select("first_name, email").in("auth_id", userIds),
    ]);
    if (!event || !creators || creators.length === 0) return;

    // Once the event has started (e.g. door-time promotions) an email is just noise.
    if (new Date(event.date).getTime() <= Date.now()) return;

    const results = await Promise.allSettled(
      creators
        .filter((c) => c.email)
        .map((c) => sendWaitlistPromotionEmail(c.email, c.first_name || "there", event))
    );
    for (const r of results) {
      if (r.status === "rejected") console.error("Waitlist promotion email failed:", r.reason);
      else if (r.value?.error) console.error("Waitlist promotion email failed:", r.value.error);
    }
  } catch (err) {
    console.error("Waitlist promotion emails failed:", err);
  }
}

// Fills any open confirmed spots from the waitlist, oldest first, and returns who moved.
// Not exported: callers are responsible for their own authorization (the admin action
// above, or cancelRsvp after it has verified the cancelling user).
async function promoteWaitlistedSpots(
  eventId: string
): Promise<{ promoted: number; promotedUserIds: string[] }> {
  const none = { promoted: 0, promotedUserIds: [] as string[] };
  const supabase = getSupabaseAdmin();

  // Get event capacity
  const { data: event } = await supabase
    .from("events")
    .select("max_capacity")
    .eq("id", eventId)
    .single();

  if (!event?.max_capacity) return none;

  // Count current confirmed + checked_in
  const { count: activeCount } = await supabase
    .from("rsvps")
    .select("*", { count: "exact", head: true })
    .eq("event_id", eventId)
    .in("status", ["confirmed", "checked_in"]);

  const spotsAvailable = event.max_capacity - (activeCount ?? 0);
  if (spotsAvailable <= 0) return none;

  // Get next waitlisted people in order
  const { data: waitlisted } = await supabase
    .from("rsvps")
    .select("id")
    .eq("event_id", eventId)
    .eq("status", "waitlisted")
    .order("created_at", { ascending: true })
    .limit(spotsAvailable);

  if (!waitlisted || waitlisted.length === 0) return none;

  // Only rows that are still waitlisted flip (and come back), so two cancellations racing
  // each other can't both claim — or both email — the same person.
  const { data: promotedRows, error } = await supabase
    .from("rsvps")
    .update({ status: "confirmed" })
    .in("id", waitlisted.map((r) => r.id))
    .eq("status", "waitlisted")
    .select("user_id");

  if (error) {
    console.error("Waitlist promotion error:", error);
    return none;
  }

  const promotedUserIds = (promotedRows ?? []).map((r: { user_id: string }) => r.user_id);
  return { promoted: promotedUserIds.length, promotedUserIds };
}
