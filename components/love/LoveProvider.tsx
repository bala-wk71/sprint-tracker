"use client";

import { createContext, useContext, useEffect } from "react";
import { useTheme } from "next-themes";
import { usePathname, useRouter } from "next/navigation";

type Role = "recipient" | "giver" | null;

const LoveContext = createContext<Role>(null);

/** Who this account is in the birthday gift; decided on the server. */
export function useLoveRole() {
  return useContext(LoveContext);
}

const APPLIED_KEY = "nikita-theme-applied";
const LANDED_KEY = "nikita-birthday-landed";

export function LoveProvider({
  role,
  children,
}: {
  role: Role;
  children: React.ReactNode;
}) {
  const { setTheme } = useTheme();
  const router = useRouter();
  const pathname = usePathname();

  // The first time she opens the app, it is already dressed in her theme.
  // After that her own choice in the picker wins.
  useEffect(() => {
    if (role !== "recipient") return;
    try {
      if (localStorage.getItem(APPLIED_KEY)) return;
      localStorage.setItem(APPLIED_KEY, "1");
    } catch {
      return;
    }
    setTheme("nikita");
  }, [role, setTheme]);

  // ...and the first page she lands on is her birthday page, once per device.
  useEffect(() => {
    if (role !== "recipient" || pathname === "/love") return;
    try {
      if (localStorage.getItem(LANDED_KEY)) return;
      localStorage.setItem(LANDED_KEY, "1");
    } catch {
      return;
    }
    router.replace("/love");
  }, [role, pathname, router]);

  return <LoveContext.Provider value={role}>{children}</LoveContext.Provider>;
}
