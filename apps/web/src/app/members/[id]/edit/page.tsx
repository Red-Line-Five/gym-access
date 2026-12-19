import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession, withGym } from "@/lib/session.ts";
import { deleteMember, updateMember } from "../../actions.ts";

export default async function EditMember({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const s = await requireSession();
  const [m] = await withGym(s, (q) =>
    q<{ full_name: string; phone: string | null; employee_no: number }>("select full_name, phone, employee_no from members where id = $1", [id]));
  if (!m) notFound();
  return (
    <div className="stack" style={{ maxWidth: 620 }}>
      <div><Link href="/members">&larr; Members</Link></div>
      <h1>Edit {m.full_name}</h1>
      {sp.error && <div className="flash err">{sp.error}</div>}
      <form action={updateMember.bind(null, id)} className="card stack">
        <div><label htmlFor="name">Full name</label>
          <div><input id="name" name="name" required defaultValue={m.full_name} style={{ width: "100%", marginTop: 6 }} /></div></div>
        <div><label htmlFor="phone">WhatsApp number</label>
          <div><input id="phone" name="phone" type="tel" inputMode="tel" required defaultValue={m.phone ?? ""} style={{ width: 260, marginTop: 6 }} /></div></div>
        <div className="row">
          <button className="primary">Save</button>
          <Link className="btn" href={`/members/${id}/face`}>Change photo</Link>
        </div>
      </form>
      <form action={deleteMember.bind(null, id)} className="card stack">
        <strong>Remove this member</strong>
        <div className="muted">They are taken off the door and their payment history is deleted. This cannot be undone.</div>
        <label className="row" style={{ gap: 10, fontWeight: 500 }}><input type="checkbox" name="confirm" /> Yes, remove {m.full_name} (door {m.employee_no})</label>
        <div><button className="bad">Remove member</button></div>
      </form>
    </div>
  );
}
