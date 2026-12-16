import { createServerClient } from "@supabase/ssr";
import type { UserAppMetadata, UserMetadata } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { cache } from "react";
import type { Database } from "./types";

// Memoized per request: every server component / helper in a render pass
// shares one client instead of constructing its own.
export const createClient = cache(async () => {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing sessions.
          }
        },
      },
    }
  );
});

/** The signed-in user, as read from their verified access token. */
export type AppUser = {
  id: string;
  email: string | undefined;
  user_metadata: UserMetadata;
  app_metadata: UserAppMetadata;
};

// Memoized per request. getClaims() verifies the access token's signature
// locally against the project's cached public keys (ES256), so this costs no
// network round trip to Supabase Auth; getUser() cost one on every page,
// action and API call. It still refreshes a session that is about to expire.
export const getUser = cache(async (): Promise<AppUser | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return {
    id: claims.sub,
    email: claims.email,
    user_metadata: claims.user_metadata ?? {},
    app_metadata: claims.app_metadata ?? {},
  };
});
