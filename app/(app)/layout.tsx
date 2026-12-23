import { redirect } from "next/navigation";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";
import { QuickLog } from "@/components/health/QuickLog";
import { FocusTimerProvider } from "@/components/timer/FocusTimerProvider";
import { createClient, getUser } from "@/lib/supabase/server";
import { levelFromXp } from "@/lib/gamification";
import { XpToaster } from "@/components/shared/XpToaster";
import { AchievementSync } from "@/components/dashboard/AchievementSync";
import { MascotOverlay } from "@/components/dashboard/MascotOverlay";
import { LoveProvider } from "@/components/love/LoveProvider";
import { loveRole } from "@/lib/love";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getUser();

  if (!user) {
    redirect("/login");
  }

  const supabase = await createClient();
  const [{ data: totalXp }, { count: reviewingCount }] = await Promise.all([
    supabase.rpc("total_xp"),
    supabase
      .from("reviewer_relationships")
      .select("id", { count: "exact", head: true })
      .eq("reviewer_id", user.id),
  ]);
  const level = levelFromXp(Number(totalXp ?? 0));

  const meta = user.user_metadata ?? {};
  const sidebarUser = {
    name:
      (meta.full_name as string | undefined) ??
      (meta.name as string | undefined) ??
      user.email?.split("@")[0] ??
      "User",
    email: user.email ?? "",
    avatarUrl: (meta.avatar_url as string | undefined) ?? null,
    level: level.level,
    levelTitle: level.title,
    levelProgressPct: Math.min(
      100,
      Math.round((level.progress / level.span) * 100)
    ),
  };

  return (
    // The focus timer lives above every page so it keeps running, alerting
    // and logging while you move around the app.
    <LoveProvider role={loveRole(user.email)}>
    <FocusTimerProvider>
      <div className="flex min-h-dvh">
        <Sidebar user={sidebarUser} isReviewer={(reviewingCount ?? 0) > 0} />
        {/* min-w-0: without it this flex child cannot shrink below the widest
            row inside it, so one wide table or button cluster drags the entire
            page sideways on a phone instead of wrapping.
            --sidebar-w is set by Sidebar so collapsing it doesn't leave a gap. */}
        <div className="flex min-w-0 flex-1 flex-col transition-[margin] duration-200 md:ml-[var(--sidebar-w,15rem)]">
          <Header />
          {/* Bottom padding on phones clears the tab bar. */}
          <main className="flex-1 p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:p-6 md:pb-6">
            {children}
          </main>
        </div>
        {/* Logging water or a weight has to be possible from wherever you are —
            having to navigate to the Health tab first is the friction that turns
            a daily habit into a weekly one. */}
        <QuickLog />
        {/* XP popups, plus the two checks that feed them when the app opens:
            wager/decay settlement and newly earned badges. They used to live
            on the dashboard, which is no longer the landing page. */}
        <XpToaster
          level={sidebarUser.level}
          levelTitle={sidebarUser.levelTitle}
          levelProgressPct={sidebarUser.levelProgressPct}
        />
        <MascotOverlay />
        <AchievementSync />
      </div>
    </FocusTimerProvider>
    </LoveProvider>
  );
}
