"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export const COLOR_PALETTES = [
  { id: "blue", label: "Cobalt", swatch: "#2563eb" },
  { id: "emerald", label: "Emerald", swatch: "#059669" },
  { id: "violet", label: "Violet", swatch: "#7c3aed" },
  { id: "amber", label: "Amber", swatch: "#d97706" },
  { id: "rose", label: "Rose", swatch: "#e11d48" },
  { id: "cyan", label: "Cyan", swatch: "#0891b2" },
];

const ThemeContext = createContext({
  theme: "dark",
  palette: "blue",
  personalTheme: "dark",
  personalPalette: "blue",
  setTheme: () => {},
  toggleTheme: () => {},
  setPalette: () => {},
  setRoomThemeOverride: () => {},
  clearRoomThemeOverride: () => {},
});

const THEME_STORAGE_KEY = "codecollab_theme";
const PALETTE_STORAGE_KEY = "codecollab_palette";

export function ThemeProvider({ children }) {
  const [personalTheme, setPersonalTheme] = useState("dark");
  const [personalPalette, setPersonalPalette] = useState("blue");
  const [roomOverride, setRoomOverride] = useState(null);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === "light" || savedTheme === "dark") {
        setPersonalTheme(savedTheme);
      }
      const savedPalette = localStorage.getItem(PALETTE_STORAGE_KEY);
      if (
        savedPalette &&
        COLOR_PALETTES.some((p) => p.id === savedPalette)
      ) {
        setPersonalPalette(savedPalette);
      }
    } catch {
      // ignore storage access issues
    }
  }, []);

  const effectiveTheme = roomOverride?.theme || personalTheme;
  const effectivePalette = roomOverride?.palette || personalPalette;

  useEffect(() => {
    const root = document.documentElement;
    if (effectiveTheme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    root.dataset.palette = effectivePalette;
  }, [effectiveTheme, effectivePalette]);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, personalTheme);
      localStorage.setItem(PALETTE_STORAGE_KEY, personalPalette);
    } catch {
      // ignore
    }
  }, [personalTheme, personalPalette]);

  const setTheme = useCallback((next) => {
    if (next === "light" || next === "dark") {
      setPersonalTheme(next);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setPersonalTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const setPalette = useCallback((nextPalette) => {
    if (COLOR_PALETTES.some((p) => p.id === nextPalette)) {
      setPersonalPalette(nextPalette);
    }
  }, []);

  const setRoomThemeOverride = useCallback((nextOverride) => {
    if (!nextOverride) {
      setRoomOverride(null);
      return;
    }
    const nextTheme =
      nextOverride.theme === "light" || nextOverride.theme === "dark"
        ? nextOverride.theme
        : "dark";
    const nextPalette = COLOR_PALETTES.some(
      (p) => p.id === nextOverride.palette
    )
      ? nextOverride.palette
      : "blue";
    setRoomOverride((prev) => {
      if (prev && prev.theme === nextTheme && prev.palette === nextPalette) {
        return prev;
      }
      return { theme: nextTheme, palette: nextPalette };
    });
  }, []);

  const clearRoomThemeOverride = useCallback(() => {
    setRoomOverride(null);
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme: effectiveTheme,
        palette: effectivePalette,
        personalTheme,
        personalPalette,
        setTheme,
        toggleTheme,
        setPalette,
        setRoomThemeOverride,
        clearRoomThemeOverride,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
