"use client";

import { createContext, useContext, useEffect } from "react";
import { useTheme } from "next-themes";

type Role = "recipient" | "giver" | null;

const LoveContext = createContext<Role>(null);

/** Who this account is in the birthday gift; decided on the server. */
export function useLoveRole() {
  return useContext(LoveContext);
}

const APPLIED_KEY = "nikita-theme-applied";

export function LoveProvider({
  role,
  children,
}: {
  role: Role;
  children: React.ReactNode;
}) {
  const { setTheme } = useTheme();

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

  return <LoveContext.Provider value={role}>{children}</LoveContext.Provider>;
}
