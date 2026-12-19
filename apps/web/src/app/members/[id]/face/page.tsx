import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession, withGym } from "@/lib/session.ts";
import { saveFacePhoto } from "../../actions.ts";
import FaceCapture from "./FaceCapture.tsx";

export default async function Face({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; done?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const s = await requireSession();
  const [m] = await withGym(s, (q) =>
    q<{ full_name: string; face_path: string | null }>("select full_name, face_path from members where id = $1", [id]));
  if (!m) notFound();
  return (
    <div className="stack" style={{ maxWidth: 620 }}>
      <div><Link href="/members">&larr; Members</Link></div>
      <h1>Photo for the door</h1>
      <p className="muted" style={{ margin: 0 }}>
        {m.full_name}: face the camera, good light, no cap or sunglasses. The door recognises them from this photo.
      </p>
      {sp.done && <div className="flash">{sp.done}</div>}
      {sp.error && <div className="flash err">{sp.error}</div>}
      {m.face_path && (
        <div className="card row">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/faces/${id}?v=${encodeURIComponent(m.face_path)}`} alt={`Current photo of ${m.full_name}`} width={96} style={{ borderRadius: 10 }} />
          <span className="muted">Current photo. A new one replaces it.</span>
        </div>
      )}
      <FaceCapture action={saveFacePhoto.bind(null, id)} />
      <div><Link href={`/members/${id}/pay`}>Skip for now and record a payment</Link></div>
    </div>
  );
}
