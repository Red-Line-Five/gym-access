import { login } from "../actions.ts";
import { LIVE } from "@/lib/mode.ts";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  if (LIVE) {
    return (
      <div className="card" style={{ maxWidth: 460, margin: "40px auto" }}>
        <h1>Gym Access</h1>
        <p className="muted">Sign in with the email and password the gym owner gave you.</p>
        {sp.error && <div className="flash err">{sp.error}</div>}
        <form action={login} className="stack">
          <div><label htmlFor="email">Email</label>
            <div><input id="email" name="email" type="email" autoComplete="username" required style={{ width: "100%", marginTop: 6 }} /></div></div>
          <div><label htmlFor="password">Password</label>
            <div><input id="password" name="password" type="password" autoComplete="current-password" required style={{ width: "100%", marginTop: 6 }} /></div></div>
          <button className="primary">Sign in</button>
        </form>
      </div>
    );
  }
  return (
    <div className="card" style={{ maxWidth: 460, margin: "40px auto" }}>
      <h1>Gym Access</h1>
      <p className="muted">Demo mode: no password. Pick who you are. In the live version this is a normal email and password login.</p>
      <form action={login} className="stack">
        <div className="seg">
          <label><input type="radio" name="who" value="employee" defaultChecked /><span>Reception</span></label>
          <label><input type="radio" name="who" value="owner" /><span>Owner</span></label>
        </div>
        <button className="primary">Continue</button>
      </form>
    </div>
  );
}
