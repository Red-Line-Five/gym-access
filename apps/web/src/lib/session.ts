import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { asUser, type Q } from "./db.ts";
import { GYM_ID as DEMO_GYM_ID, USERS } from "./demo-users.ts";
import { LIVE } from "./mode.ts";
import { ACCESS_COOKIE, userFromToken } from "./auth.ts";

export interface Session { uid: string; role: "owner" | "employee"; label: string; gymId: string; gymName: string }

/** The staff row that links a signed-in user to their gym (RLS lets a user read only their own). */
export async function staffLink(uid: string): Promise<{ gym_id: string; role: "owner" | "employee"; name: string } | null> {
  const rows = await asUser(uid, (q) =>
    q<{ gym_id: string; role: "owner" | "employee"; name: string }>(
      "select s.gym_id, s.role, g.name from staff s join gyms g on g.id = s.gym_id where s.user_id = $1 order by s.role desc limit 1", [uid]));
  return rows[0] ?? null;
}

// cache(): the layout and the page both ask, but Supabase is only asked once per request.
export const getSession = cache(async (): Promise<Session | null> => {
  const jar = await cookies();
  if (!LIVE) {
    const uid = jar.get("uid")?.value;
    const u = Object.values(USERS).find((x) => x.id === uid);
    if (!u) return null;
    return { uid: u.id, role: u.id === USERS.owner.id ? "owner" : "employee", label: u.label, gymId: DEMO_GYM_ID, gymName: "Cedars Fitness (demo data)" };
  }
  const token = jar.get(ACCESS_COOKIE)?.value;
  if (!token) return null;
  const user = await userFromToken(token);
  if (!user) return null;
  const link = await staffLink(user.id);
  if (!link) return null;
  return { uid: user.id, role: link.role, label: user.email ?? "Staff", gymId: link.gym_id, gymName: link.name };
});

export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}

export interface Gym { id: string; name: string; price_usd: number; lbp_rate: number }

/** Run a query function as the signed-in user, with the gym loaded. */
export async function withGym<T>(s: Session, fn: (q: Q, gym: Gym) => Promise<T>): Promise<T> {
  return asUser(s.uid, async (q) => {
    const rows = await q<{ id: string; name: string; price_usd: string; lbp_rate: number }>("select * from gyms where id = $1", [s.gymId]);
    const r = rows[0];
    if (!r) throw new Error("Gym not found for this account");
    return fn(q, { id: r.id, name: r.name, price_usd: Number(r.price_usd), lbp_rate: r.lbp_rate });
  });
}
