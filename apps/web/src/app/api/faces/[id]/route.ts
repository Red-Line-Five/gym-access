import { getSession, withGym } from "@/lib/session.ts";
import { loadFace } from "@/lib/faces.ts";

// Shows a member's door photo to signed-in staff of the same gym only (the bucket is private).
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const s = await getSession();
  if (!s) return new Response("Sign in first", { status: 401 });
  const { id } = await params;
  const [m] = await withGym(s, (q) => q<{ face_path: string | null }>("select face_path from members where id = $1", [id]));
  if (!m?.face_path) return new Response("No photo", { status: 404 });
  const jpeg = await loadFace(m.face_path);
  if (!jpeg) return new Response("No photo", { status: 404 });
  return new Response(Buffer.from(jpeg), { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=300" } });
}
