"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireSession, withGym } from "@/lib/session.ts";
import { checkPhone } from "@/lib/phone.ts";
import { MAX_FACE_BYTES, isJpeg, removeFace, saveFace } from "@/lib/faces.ts";

function back(path: string, kind: "done" | "error", message: string): never {
  redirect(`${path}?${kind}=${encodeURIComponent(message)}`);
}

const field = (fd: FormData, name: string): string => String(fd.get(name) ?? "").replace(/\s+/g, " ").trim();

export async function addMember(fd: FormData): Promise<void> {
  const s = await requireSession();
  const name = field(fd, "name");
  const p = checkPhone(field(fd, "phone"));
  if (!name) back("/members/new", "error", "Enter the member's name");
  if ("error" in p) back("/members/new", "error", p.error);
  let id = "";
  try {
    id = await withGym(s, async (q, gym) => {
      const [m] = await q<{ id: string }>("insert into members (gym_id, full_name, phone) values ($1, $2, $3) returning id", [gym.id, name, p.phone]);
      return m.id;
    });
  } catch (e) {
    back("/members/new", "error", e instanceof Error ? e.message : "Could not save");
  }
  revalidatePath("/members");
  // Next: the photo for the door, then the first payment.
  back(`/members/${id}/face`, "done", `${name} added. Take a photo for the door, then record the first payment.`);
}

export async function updateMember(id: string, fd: FormData): Promise<void> {
  const s = await requireSession();
  const name = field(fd, "name");
  const p = checkPhone(field(fd, "phone"));
  if (!name) back(`/members/${id}/edit`, "error", "Enter the member's name");
  if ("error" in p) back(`/members/${id}/edit`, "error", p.error);
  try {
    await withGym(s, async (q) => {
      const r = await q("update members set full_name = $1, phone = $2 where id = $3 returning id", [name, p.phone, id]);
      if (r.length === 0) throw new Error("Member not found");
    });
  } catch (e) {
    back(`/members/${id}/edit`, "error", e instanceof Error ? e.message : "Could not save");
  }
  revalidatePath("/members");
  back("/members", "done", `${name} saved`);
}

export async function deleteMember(id: string, fd: FormData): Promise<void> {
  const s = await requireSession();
  if (fd.get("confirm") !== "on") back(`/members/${id}/edit`, "error", "Tick the box to confirm the removal");
  let name = "";
  try {
    name = await withGym(s, async (q) => {
      const r = await q<{ full_name: string }>("delete from members where id = $1 returning full_name", [id]);
      if (r.length === 0) throw new Error("Member not found");
      return r[0].full_name;
    });
  } catch (e) {
    back(`/members/${id}/edit`, "error", e instanceof Error ? e.message : "Could not remove");
  }
  revalidatePath("/members");
  back("/members", "done", `${name} removed. The door will stop opening for them.`);
}

export async function saveFacePhoto(id: string, fd: FormData): Promise<void> {
  const s = await requireSession();
  const file = fd.get("photo");
  if (!(file instanceof Blob) || file.size === 0) back(`/members/${id}/face`, "error", "Take or choose a photo first");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isJpeg(bytes)) back(`/members/${id}/face`, "error", "The photo must be a JPEG");
  if (bytes.length > MAX_FACE_BYTES) back(`/members/${id}/face`, "error", "The photo is too large for the door (200 KB at most)");
  let message = "";
  try {
    message = await withGym(s, async (q, gym) => {
      // RLS: this only finds members of the signed-in staff member's own gym.
      const [m] = await q<{ full_name: string; paid: boolean; face_path: string | null }>(
        "select m.full_name, m.face_path, exists (select 1 from payments p where p.member_id = m.id) as paid from members m where m.id = $1", [id]);
      if (!m) throw new Error("Member not found");
      const facePath = `${gym.id}/${id}-${Date.now()}.jpg`;
      await saveFace(facePath, bytes);
      await q("update members set face_path = $1 where id = $2", [facePath, id]);
      // The door keeps only the new photo, so the old file is not needed. A failed clean-up does not undo the save.
      if (m.face_path && m.face_path !== facePath) await removeFace(m.face_path).catch(() => undefined);
      return m.paid
        ? `Photo saved for ${m.full_name}. It goes to the door within a minute.`
        : `Photo saved for ${m.full_name}. It goes to the door with the first payment.`;
    });
  } catch (e) {
    back(`/members/${id}/face`, "error", e instanceof Error ? e.message : "Could not save the photo");
  }
  revalidatePath("/members");
  back(`/members/${id}/pay`, "done", message);
}
