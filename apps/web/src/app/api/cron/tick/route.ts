// The scheduled job: for every gym, queue the "ends in 2 days" reminders, then send what is waiting
// (receipts, reminders, closed-day messages) through WhatsApp Business.
// Safe to call as often as you like: reminders are once per period, and each message is claimed by one run only.
// Call it with  Authorization: Bearer CRON_SECRET  (Vercel Cron does this by itself; see README for every minute).
import { WhatsAppClient } from "@gym/whatsapp";
import { processMessages } from "@gym/sender";
import { gymsForSchedule, messageStore, queueReminders } from "@/lib/service.ts";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface GymResult { gym: string; reminders: number; sent: number; retry: number; failed: number; note?: string }

export async function GET(req: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });

  const token = process.env.WA_TOKEN;
  const started = Date.now();
  const gyms = await gymsForSchedule();
  const results: GymResult[] = [];
  for (const [i, g] of gyms.entries()) {
    // Each gym gets a fair share of the time left, so one gym's long queue never stops the others being sent.
    const share = Math.max(3_000, (45_000 - (Date.now() - started)) / (gyms.length - i));
    const gymStarted = Date.now();
    const r: GymResult = { gym: g.name, reminders: 0, sent: 0, retry: 0, failed: 0 };
    try {
      r.reminders = await queueReminders(g.id);
      if (!token || !g.whatsapp_phone_number_id) {
        r.note = !token ? "WA_TOKEN is not set: messages stay queued" : "No WhatsApp number set for this gym: messages stay queued";
      } else {
        const wa = new WhatsAppClient({ phoneNumberId: g.whatsapp_phone_number_id, accessToken: token });
        const store = messageStore(g.id);
        // Batches of 20 until the queue is empty or this gym's share of the time is used.
        while (Date.now() - gymStarted < share) {
          const s = await processMessages(store, wa);
          r.sent += s.sent; r.retry += s.retry; r.failed += s.failed;
          if (s.haltedOnBadToken) { r.note = "WhatsApp rejected the token (WA_TOKEN expired or wrong)"; break; }
          if (s.sent + s.retry + s.failed < 20) break;
        }
      }
    } catch (e) {
      r.note = e instanceof Error ? e.message : String(e);
    }
    results.push(r);
  }
  return Response.json({ ok: true, results });
}
