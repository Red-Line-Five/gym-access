// Live mode: the app talks to the real Supabase project. It switches on when DATABASE_URL is set.
// Without it the app runs the demo (local PGlite database, pick-a-user login), exactly as before.
export const LIVE = Boolean(process.env.DATABASE_URL);
