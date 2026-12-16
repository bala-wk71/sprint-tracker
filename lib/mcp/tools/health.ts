import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { logWater } from "@/app/(app)/health/actions";
import { saveBodyMetrics } from "@/app/(app)/health/body/actions";
import { saveVitals } from "@/app/(app)/health/vitals/actions";
import { logQuickSession, saveDayFood } from "@/app/(app)/daily/wrapup/actions";
import { dateArg, dayOrToday, fail, fromAction, ok } from "../shared";

// Health logging. Each tool calls the same Server Action the app's own
// screens use, so validation, XP and goal levers behave identically.

export function registerHealthTools(server: McpServer) {
  server.registerTool(
    "log_vitals",
    {
      title: "Log watch vitals",
      description:
        "Save a day's numbers from the user's smartwatch: steps, heart rate, sleep, SpO2, active calories, distance, stress. Only the fields given change, so it is safe to log steps in the evening after sleep was logged in the morning. Use day totals as the watch app shows them.",
      inputSchema: z.object({
        date: dateArg,
        steps: z.number().int().min(0).max(200000).optional(),
        resting_hr: z.number().int().min(20).max(250).optional().describe("Resting heart rate, bpm"),
        avg_hr: z.number().int().min(20).max(250).optional().describe("Average heart rate, bpm"),
        max_hr: z.number().int().min(20).max(250).optional().describe("Highest heart rate, bpm"),
        sleep_hours: z.number().min(0).max(24).optional().describe("Total sleep, hours (e.g. 7.5)"),
        spo2_pct: z.number().min(50).max(100).optional().describe("Blood oxygen, %"),
        active_kcal: z.number().int().min(0).max(20000).optional(),
        distance_km: z.number().min(0).max(1000).optional(),
        stress: z.number().int().min(0).max(100).optional().describe("Stress score 0-100, if the watch gives one"),
        notes: z.string().max(1000).optional(),
      }),
    },
    async (a) => {
      const logDate = await dayOrToday(a.date);
      const result = await saveVitals({
        logDate,
        steps: a.steps,
        restingHr: a.resting_hr,
        avgHr: a.avg_hr,
        maxHr: a.max_hr,
        sleepMinutes: a.sleep_hours === undefined ? undefined : Math.round(a.sleep_hours * 60),
        spo2Pct: a.spo2_pct,
        activeKcal: a.active_kcal,
        distanceKm: a.distance_km,
        stress: a.stress,
        notes: a.notes,
        source: "mcp",
      });
      return result.ok ? ok(`Saved vitals for ${logDate}.`) : fail(result.error);
    }
  );

  server.registerTool(
    "log_water",
    {
      title: "Log water",
      description: "Add one drink of water. Call once per drink; amounts add up over the day.",
      inputSchema: z.object({
        amount_ml: z.number().int().min(1).max(5000),
        date: dateArg,
      }),
    },
    async (a) => {
      const logDate = await dayOrToday(a.date);
      const result = await logWater({ logDate, amountMl: a.amount_ml });
      if (!result.ok) return fail(result.error);
      return ok(`Logged ${a.amount_ml} ml. ${result.data.totalMl} ml so far on ${logDate}.`);
    }
  );

  server.registerTool(
    "log_weight",
    {
      title: "Log weight",
      description: "Save the day's body weight (and body fat, if known). One reading per day: logging again corrects it.",
      inputSchema: z.object({
        weight_kg: z.number().min(20).max(400),
        body_fat_pct: z.number().min(1).max(75).optional(),
        date: dateArg,
      }),
    },
    async (a) => {
      const measuredOn = await dayOrToday(a.date);
      const result = await saveBodyMetrics({
        measuredOn,
        weightKg: a.weight_kg,
        ...(a.body_fat_pct !== undefined && { bodyFatPct: a.body_fat_pct }),
      });
      return fromAction(result, `Saved ${a.weight_kg} kg for ${measuredOn}.`);
    }
  );

  server.registerTool(
    "log_workout",
    {
      title: "Log a workout",
      description:
        "Record a training session as one entry: what it was and how long. Counts toward training goals and the tracked day. Name it like the user's split (e.g. 'Push', 'Pull', 'Legs') or the activity ('5k run', 'Badminton').",
      inputSchema: z.object({
        name: z.string().min(1).max(80),
        activity: z.enum(["strength", "cardio", "walk", "sport", "other"]),
        minutes: z.number().int().min(1).max(600),
        date: dateArg,
      }),
    },
    async (a) => {
      const logDate = await dayOrToday(a.date);
      const result = await logQuickSession({ logDate, name: a.name, activity: a.activity, minutes: a.minutes });
      return fromAction(result, `Logged ${a.name}, ${a.minutes} min, on ${logDate}.`);
    }
  );

  server.registerTool(
    "log_food",
    {
      title: "Log food",
      description:
        "Save what the user ate, split into meals with one entry per food. Estimate quantities and nutrition yourself from what they said (Indian home portions where it applies), then save. Each call adds meals; it does not replace earlier ones.",
      inputSchema: z.object({
        date: dateArg,
        meals: z
          .array(
            z.object({
              meal_type: z.enum(["breakfast", "lunch", "dinner", "snack"]),
              said: z.string().max(2000).describe("The user's own words for this meal"),
              items: z
                .array(
                  z.object({
                    name: z.string().min(1).max(120),
                    qty: z.number().positive().max(10000),
                    unit: z.string().min(1).max(30).describe("e.g. g, ml, piece, cup, katori"),
                    kcal: z.number().min(0).max(20000),
                    protein_g: z.number().min(0).max(2000),
                    carbs_g: z.number().min(0).max(2000),
                    fat_g: z.number().min(0).max(2000),
                    fiber_g: z.number().min(0).max(2000).optional(),
                  })
                )
                .min(1)
                .max(30),
            })
          )
          .min(1)
          .max(12),
      }),
    },
    async (a) => {
      const logDate = await dayOrToday(a.date);
      const result = await saveDayFood({
        logDate,
        meals: a.meals.map((m) => ({ mealType: m.meal_type, said: m.said, items: m.items })),
      });
      const kcal = a.meals.flatMap((m) => m.items).reduce((s, i) => s + i.kcal, 0);
      const protein = a.meals.flatMap((m) => m.items).reduce((s, i) => s + i.protein_g, 0);
      return fromAction(
        result,
        `Saved ${a.meals.length} meal(s) for ${logDate}: ${Math.round(kcal)} kcal, ${Math.round(protein)} g protein.`
      );
    }
  );
}
