// Server-only access with the Supabase service_role key: face photos in Storage, staff logins (Auth admin),
// WhatsApp delivery receipts and the scheduled sender. Server code only (it reads a secret from the server env).
// Every caller checks who is asking BEFORE using it,
// because this key bypasses row-level security. Never import this from a client component.
import { SupabaseMessageStore } from "@gym/sender";

function env(): { url: string; key: string } {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_KEY must be set on the server");
  return { url: url.replace(/\/+$/, ""), key };
}

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  const { url, key } = env();
  const headers = new Headers(init.headers);
  headers.set("apikey", key);
  headers.set("authorization", `Bearer ${key}`);
  return fetch(`${url}${path}`, { ...init, headers, cache: "no-store" });
}

async function ok(res: Response, what: string): Promise<Response> {
  if (!res.ok) throw new Error(`${what} failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  return res;
}

// ---------------------------------------------------------------- face photos

const BUCKET = "faces";

export async function putFace(path: string, jpeg: Uint8Array): Promise<void> {
  await ok(await call(`/storage/v1/object/${BUCKET}/${path}`, {
    method: "POST",
    headers: { "content-type": "image/jpeg", "x-upsert": "true" },
    body: Buffer.from(jpeg),
  }), "Saving the photo");
}

export async function deleteFace(path: string): Promise<void> {
  const res = await call(`/storage/v1/object/${BUCKET}/${path}`, { method: "DELETE" });
  if (!res.ok && res.status !== 400 && res.status !== 404) await ok(res, "Deleting the old photo");
}

export async function getFace(path: string): Promise<Uint8Array | null> {
  const res = await call(`/storage/v1/object/${BUCKET}/${path}`);
  if (res.status === 400 || res.status === 404) return null;
  await ok(res, "Reading the photo");
  return new Uint8Array(await res.arrayBuffer());
}

// ---------------------------------------------------------------- staff logins

export interface StaffLogin { user_id: string; role: "owner" | "employee"; email: string | null }

export async function listStaff(gymId: string): Promise<StaffLogin[]> {
  const res = await ok(await call(`/rest/v1/staff?gym_id=eq.${encodeURIComponent(gymId)}&select=user_id,role`), "Reading staff");
  const rows = (await res.json()) as Array<{ user_id: string; role: "owner" | "employee" }>;
  return Promise.all(rows.map(async (r) => {
    const u = await call(`/auth/v1/admin/users/${encodeURIComponent(r.user_id)}`);
    const email = u.ok ? ((await u.json()) as { email?: string }).email ?? null : null;
    return { ...r, email };
  }));
}

/** Creates the login (or finds it, if this email already has one) and links it to the gym as an employee. */
export async function addEmployee(gymId: string, email: string, password: string): Promise<void> {
  const res = await call("/auth/v1/admin/users", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password, email_confirm: true }),
  });
  if (!res.ok) {
    const text = await res.text();
    if (res.status === 422 || /already/i.test(text)) throw new Error("This email already has a login. Use another email, or ask for help moving it to this gym.");
    throw new Error(`Creating the login failed (${res.status}): ${text.slice(0, 200)}`);
  }
  const user = (await res.json()) as { id: string };
  await ok(await call("/rest/v1/staff", {
    method: "POST",
    headers: { "content-type": "application/json", prefer: "return=minimal" },
    body: JSON.stringify({ user_id: user.id, gym_id: gymId, role: "employee" }),
  }), "Linking the login to the gym");
}

/** Unlinks an employee from the gym and deletes their login. Owners are never removed here. */
export async function removeEmployee(gymId: string, userId: string): Promise<void> {
  await ok(await call(
    `/rest/v1/staff?gym_id=eq.${encodeURIComponent(gymId)}&user_id=eq.${encodeURIComponent(userId)}&role=eq.employee`,
    { method: "DELETE", headers: { prefer: "return=minimal" } }), "Removing the employee");
  const still = await ok(await call(`/rest/v1/staff?user_id=eq.${encodeURIComponent(userId)}&select=gym_id`), "Checking the login");
  if (((await still.json()) as unknown[]).length === 0) {
    await call(`/auth/v1/admin/users/${encodeURIComponent(userId)}`, { method: "DELETE" });
  }
}

// ---------------------------------------------------------------- WhatsApp + schedule

export function messageStore(gymId: string): SupabaseMessageStore {
  const { url, key } = env();
  return new SupabaseMessageStore({ url, serviceKey: key, gymId });
}

export async function gymsForSchedule(): Promise<Array<{ id: string; name: string; whatsapp_phone_number_id: string | null }>> {
  const res = await ok(await call("/rest/v1/gyms?select=id,name,whatsapp_phone_number_id"), "Reading gyms");
  return (await res.json()) as Array<{ id: string; name: string; whatsapp_phone_number_id: string | null }>;
}

export async function queueReminders(gymId: string): Promise<number> {
  const res = await ok(await call("/rest/v1/rpc/queue_expiry_reminders", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ p_gym: gymId, p_days: 2 }),
  }), "Queueing reminders");
  return Number(await res.json());
}
