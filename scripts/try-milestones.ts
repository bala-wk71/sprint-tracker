// Asks the coach for milestones on a made-up goal and prints what it parsed,
// without touching the database. Usage:
//   npx tsx scripts/try-milestones.ts [2026-12-24]
import { readFileSync } from "node:fs";

for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}

async function main() {
  const [today = new Date().toISOString().slice(0, 10)] = process.argv.slice(2);
  const { generateResponse } = await import("../lib/ai/gemini");
  const { buildMilestonePrompt, parseMilestoneDrafts } = await import("../lib/ai/milestones");

  const goal = {
    title: "Emergency fund of 3 months",
    why: "So a bad month at work or a hospital bill doesn't mean borrowing",
    startDate: "2026-10-01",
    targetDate: "2027-06-30",
    trackType: "number",
    startValue: 0.5,
    targetValue: 3,
    currentValue: 1.1,
    unit: "months",
  };
  const existing = [{ title: "Move the fund to its own account", targetDate: "2027-01-15", trackType: "steps", status: "active" }];

  const started = Date.now();
  const text = await generateResponse(
    buildMilestonePrompt(goal, { today, existing }),
    [{ role: "user", parts: [{ text: "Suggest milestones for this goal." }] }],
    { temperature: 0.4, quality: "good" }
  );
  const { drafts, dropped } = parseMilestoneDrafts(text, goal, today, existing.map((e) => e.title));

  console.log(`${((Date.now() - started) / 1000).toFixed(1)}s · ${drafts.length} drafts · ${dropped.length} dropped`);
  for (const d of drafts) {
    const measure =
      d.kind === "number"
        ? `${d.start_value ?? "?"} → ${d.target_value} ${d.unit ?? ""}`.trim()
        : d.kind === "steps"
          ? `done when: ${d.steps?.join("; ")}`
          : `${d.times_per_week}× a week`;
    console.log(`\n${d.target_date}  ${d.title}  [${d.kind}, weight ${d.weight}]`);
    console.log(`  ${measure}`);
    console.log(`  next: ${d.next_step}`);
    if (d.why) console.log(`  why: ${d.why}`);
  }
  if (dropped.length) console.log("\nDropped:", dropped);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
