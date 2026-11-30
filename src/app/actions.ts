"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { canEdit } from "@/lib/permissions";
import { processRecording } from "@/lib/processing";
import {
  deleteRecording,
  getRecording,
  isProcessing,
  isStale,
  updateLeadDetails,
  updateQualification,
} from "@/lib/recordings";
import { REASONS, isQualification } from "@/lib/reasons";
import { getCurrentUser } from "@/lib/session";
import { deleteStored } from "@/lib/storage";

export type ActionResult = { ok: true } | { ok: false; error: string };

/** Loads the recording and checks the signed-in user may change it. */
async function authorize(id: string) {
  const fail = (error: string) => ({ ok: false as const, error });
  const user = await getCurrentUser();
  if (!user) return fail("You are not signed in.");
  const rec = getRecording(id);
  if (!rec) return fail("Recording not found.");
  if (!canEdit(user, rec)) {
    return fail("Only the person who uploaded this recording or an administrator can change it.");
  }
  return { ok: true as const, user, rec };
}

export async function setQualification(
  id: string,
  qualification: string,
  reason: string,
  notes: string,
): Promise<ActionResult> {
  const a = await authorize(id);
  if (!a.ok) return a;
  if (!isQualification(qualification)) return { ok: false, error: "Invalid status." };

  reason = reason.trim().slice(0, 200);
  notes = notes.trim().slice(0, 2000);
  if (qualification !== "pending") {
    if (!REASONS[qualification].includes(reason)) {
      return { ok: false, error: "Please choose a reason." };
    }
    if (reason === "Other" && !notes) {
      return { ok: false, error: "Please describe the reason in the notes." };
    }
  }
  updateQualification(id, { qualification, reason, notes, by: a.user.email });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setLeadDetails(
  id: string,
  leadName: string,
  company: string,
): Promise<ActionResult> {
  const a = await authorize(id);
  if (!a.ok) return a;
  updateLeadDetails(id, leadName.trim().slice(0, 200), company.trim().slice(0, 200));
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function removeRecording(id: string): Promise<ActionResult> {
  const a = await authorize(id);
  if (!a.ok) return a;
  deleteRecording(id);
  await deleteStored(a.rec.stored_filename);
  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Re-runs processing for a failed or stuck recording, or regenerates the summary
 * of a finished one. An existing transcript is reused rather than transcribed again.
 */
export async function retryProcessing(id: string): Promise<ActionResult> {
  const a = await authorize(id);
  if (!a.ok) return a;
  if (isProcessing(a.rec) && !isStale(a.rec)) {
    return { ok: false, error: "This recording is still being processed." };
  }
  after(() => processRecording(id));
  revalidatePath("/", "layout");
  return { ok: true };
}
