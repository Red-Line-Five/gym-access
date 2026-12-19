// Live database: the Supabase Postgres, reached through its connection pooler.
// Each request runs in one transaction as the signed-in staff user: role `authenticated` and the user's id in
// request.jwt.claims, which is what Supabase's auth.uid() reads. So every RLS policy in schema.sql applies,
// exactly as in the demo. The connection string is a server-only secret: never expose it to the browser.
import postgres from "postgres";
import type { Q } from "./db.ts";

const g = globalThis as { __gymSql?: postgres.Sql };

function sql(): postgres.Sql {
  // prepare: false because Supabase's transaction pooler (port 6543) does not keep prepared statements.
  g.__gymSql ??= postgres(process.env.DATABASE_URL as string, { prepare: false, max: 5, idle_timeout: 20 });
  return g.__gymSql;
}

export async function asUser<T>(uid: string, fn: (q: Q) => Promise<T>): Promise<T> {
  const claims = JSON.stringify({ sub: uid, role: "authenticated" });
  const result = await sql().begin(async (tx) => {
    await tx.unsafe("select set_config('request.jwt.claims', $1, true)", [claims]);
    await tx.unsafe("set local role authenticated");
    const q: Q = async (text, params = []) => (await tx.unsafe(text, params as never[])) as never;
    return fn(q);
  });
  return result as unknown as T;
}
