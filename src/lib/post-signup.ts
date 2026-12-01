import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_NEXT, safeNextPath } from "@/lib/safe-next";

/** user_metadata key the signup form uses to remember where someone came from. */
export const POST_SIGNUP_NEXT_KEY = "post_signup_next";

/**
 * Where to send someone right after they confirm their email.
 *
 * Signing up from a shared event link requires confirming by email, which normally drops
 * them on their profile and loses the event. The signup form stashes the return path in
 * the account's user_metadata; this reads it once (clearing it) so the confirmation step
 * can send them back. It lives on the account, so it works whichever device or browser
 * opens the confirmation email, and whatever the email template looks like.
 *
 * Only applies to the generic "land on my profile" confirmation (`next` is the default),
 * never to flows with their own destination such as password reset. Always falls back to
 * `next` on any problem.
 */
export async function resolvePostConfirmPath(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any, any, any>,
  next: string
): Promise<string> {
  if (next !== DEFAULT_NEXT) return next;
  try {
    const { data: { user } } = await supabase.auth.getUser();
    const pending = user?.user_metadata?.[POST_SIGNUP_NEXT_KEY];
    if (typeof pending !== "string" || !pending) return next;

    // One-shot: clear it so it can't redirect a later confirmation.
    await supabase.auth.updateUser({ data: { [POST_SIGNUP_NEXT_KEY]: null } });
    return safeNextPath(pending, next);
  } catch {
    return next;
  }
}
