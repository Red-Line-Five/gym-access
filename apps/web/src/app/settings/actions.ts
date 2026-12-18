"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/session.ts";
import { LIVE } from "@/lib/mode.ts";

function back(kind: "done" | "error", message: string): never {
  redirect(`/settings?${kind}=${encodeURIComponent(message)}`);
}

async function ownerGym(): Promise<string> {
  const s = await requireSession();
  if (s.role !== "owner") back("error", "Only the owner can manage staff");
  if (!LIVE) back("error", "Staff logins are only in the live version");
  return s.gymId;
}

export async function addStaff(fd: FormData): Promise<void> {
  const gymId = await ownerGym();
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) back("error", "Enter a valid email");
  if (password.length < 8) back("error", "The password needs at least 8 characters");
  try {
    await (await import("@/lib/service.ts")).addEmployee(gymId, email, password);
  } catch (e) {
    back("error", e instanceof Error ? e.message : "Could not add the employee");
  }
  revalidatePath("/settings");
  back("done", `${email} can now sign in. Give them the password you chose.`);
}

export async function removeStaff(userId: string): Promise<void> {
  const gymId = await ownerGym();
  try {
    await (await import("@/lib/service.ts")).removeEmployee(gymId, userId);
  } catch (e) {
    back("error", e instanceof Error ? e.message : "Could not remove the employee");
  }
  revalidatePath("/settings");
  back("done", "Employee removed. They can no longer sign in.");
}
