// The address Meta calls with delivery receipts (sent, delivered, read, failed).
// In Meta: WhatsApp > Configuration > Webhook: https://YOUR-APP/api/whatsapp/webhook, verify token = WA_VERIFY_TOKEN,
// then subscribe to the "messages" field. Every POST is checked against WA_APP_SECRET, so nobody else can fake one.
import { handleWebhook, verifyChallenge } from "@gym/sender";
import { messageStore } from "@/lib/service.ts";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  const token = process.env.WA_VERIFY_TOKEN;
  if (!token) return new Response("WA_VERIFY_TOKEN is not set", { status: 503 });
  const challenge = verifyChallenge(new URL(req.url).searchParams, token);
  return challenge === null ? new Response("Forbidden", { status: 403 }) : new Response(challenge, { status: 200 });
}

export async function POST(req: Request): Promise<Response> {
  const secret = process.env.WA_APP_SECRET;
  if (!secret) return new Response("WA_APP_SECRET is not set", { status: 503 });
  const raw = await req.text();
  // Receipts carry the message id, which is unique across gyms, so no gym is needed to save them.
  const status = await handleWebhook(raw, req.headers.get("x-hub-signature-256"), secret, messageStore(""));
  return new Response(status === 200 ? "OK" : "Rejected", { status });
}
