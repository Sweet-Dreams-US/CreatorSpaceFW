import { cache } from "react";
import { getSupabaseAdmin } from "@/lib/supabase-server";

export interface PublicEvent {
  id: string;
  title: string;
  description: string | null;
  date: string;
  location: string | null;
  image_url: string | null;
  max_capacity: number | null;
  facebook_url: string | null;
}

/**
 * One event by id, limited to fields that are already public on the site.
 * Server-only (uses the admin client); returns null for unknown or malformed ids.
 * Memoized per request so generateMetadata and the page share one query.
 */
export const getPublicEvent = cache(async (id: string): Promise<PublicEvent | null> => {
  const { data } = await getSupabaseAdmin()
    .from("events")
    .select("id, title, description, date, location, image_url, max_capacity, facebook_url")
    .eq("id", id)
    .maybeSingle();

  return (data as PublicEvent | null) ?? null;
});
