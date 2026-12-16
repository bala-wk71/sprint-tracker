"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, getUser } from "@/lib/supabase/server";

export type VitalsResult =
  | { ok: true; data: { id: string } }
  | { ok: false; error: string };

const optionalInt = (min: number, max: number) =>
  z.number().int().min(min).max(max).nullable().optional();
const optionalNum = (min: number, max: number) =>
  z.number().min(min).max(max).nullable().optional();

const vitalsSchema = z.object({
  logDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  steps: optionalInt(0, 200_000),
  restingHr: optionalInt(20, 250),
  avgHr: optionalInt(20, 250),
  maxHr: optionalInt(20, 250),
  sleepMinutes: optionalInt(0, 1440),
  spo2Pct: optionalNum(50, 100),
  activeKcal: optionalInt(0, 20_000),
  distanceKm: optionalNum(0, 1000),
  stress: optionalInt(0, 100),
  notes: z.string().trim().max(1000).nullable().optional(),
  source: z.enum(["manual", "mcp", "import"]).default("manual"),
});

export type VitalsInput = z.input<typeof vitalsSchema>;

/**
 * Save a day's watch numbers. Only the fields given change: telling the app
 * the step count in the evening must not wipe the sleep logged that morning.
 */
export async function saveVitals(input: VitalsInput): Promise<VitalsResult> {
  const parsed = vitalsSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const user = await getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const v = parsed.data;
  const fields = {
    ...(v.steps !== undefined && { steps: v.steps }),
    ...(v.restingHr !== undefined && { resting_hr: v.restingHr }),
    ...(v.avgHr !== undefined && { avg_hr: v.avgHr }),
    ...(v.maxHr !== undefined && { max_hr: v.maxHr }),
    ...(v.sleepMinutes !== undefined && { sleep_minutes: v.sleepMinutes }),
    ...(v.spo2Pct !== undefined && { spo2_pct: v.spo2Pct }),
    ...(v.activeKcal !== undefined && { active_kcal: v.activeKcal }),
    ...(v.distanceKm !== undefined && { distance_km: v.distanceKm }),
    ...(v.stress !== undefined && { stress: v.stress }),
    ...(v.notes !== undefined && { notes: v.notes }),
  };
  if (Object.keys(fields).length === 0)
    return { ok: false, error: "Give at least one number to save." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("daily_vitals")
    .upsert(
      { owner_id: user.id, log_date: v.logDate, source: v.source, ...fields },
      { onConflict: "owner_id,log_date" }
    )
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: "Couldn't save the vitals. Try again." };

  revalidatePath("/health");
  revalidatePath("/daily");
  return { ok: true, data: { id: data.id } };
}
