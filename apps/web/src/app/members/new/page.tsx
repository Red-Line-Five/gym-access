import Link from "next/link";
import { requireSession } from "@/lib/session.ts";
import { addMember } from "../actions.ts";

export default async function NewMember({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  await requireSession();
  return (
    <div className="stack" style={{ maxWidth: 620 }}>
      <div><Link href="/members">&larr; Members</Link></div>
      <h1>Add a member</h1>
      <p className="muted" style={{ margin: 0 }}>Next you take their photo for the door, then record the first payment. To add many at once, use Import.</p>
      {sp.error && <div className="flash err">{sp.error}</div>}
      <form action={addMember} className="card stack">
        <div><label htmlFor="name">Full name</label>
          <div><input id="name" name="name" required autoFocus style={{ width: "100%", marginTop: 6 }} /></div></div>
        <div><label htmlFor="phone">WhatsApp number</label>
          <div><input id="phone" name="phone" type="tel" inputMode="tel" required placeholder="71 123 456" style={{ width: 260, marginTop: 6 }} /></div></div>
        <button className="primary" style={{ minHeight: 52 }}>Add member</button>
      </form>
    </div>
  );
}
