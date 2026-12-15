
"use client";

import React, { useEffect, useRef, useState } from "react";
import { Sun, Moon, Palette, Check, ChevronDown } from "lucide-react";
import { COLOR_PALETTES, useTheme } from "../context/themecontext";

export default function ThemePaletteControl({
  compact = false,
  valueTheme,
  valuePalette,
  onChangeTheme,
  onChangePalette,
  labelPrefix = "",
}) {
  const ctx = useTheme();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const activeTheme = valueTheme ?? ctx.theme;
  const activePalette = valuePalette ?? ctx.palette;

  const handleSetTheme = (next) => {
    if (onChangeTheme) {
      onChangeTheme(next);
    } else {
      ctx.setTheme(next);
    }
  };

  const handleSetPalette = (next) => {
    if (onChangePalette) {
      onChangePalette(next);
    } else {
      ctx.setPalette(next);
    }
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("pointerdown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const currentPalette =
    COLOR_PALETTES.find((p) => p.id === activePalette) ||
    COLOR_PALETTES[0];

  return (
    <div
      ref={containerRef}
      className="relative z-[100] flex items-center gap-2"
    >
      {/* Theme Toggle */}
      <button
        type="button"
        onClick={() =>
          handleSetTheme(activeTheme === "dark" ? "light" : "dark")
        }
        aria-label={`Switch to ${
          activeTheme === "dark" ? "light" : "dark"
        } mode`}
        title="Toggle appearance"
        className={`
          ${compact ? "h-9 w-9" : "h-10 w-10"}
          inline-flex items-center justify-center
          rounded-xl border
          border-slate-200 dark:border-slate-700
          glass-subtle
          hover:bg-slate-100 dark:hover:bg-slate-800
          text-slate-700 dark:text-slate-200
          transition-all duration-200
          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent
        `}
      >
        {activeTheme === "dark" ? (
          <Sun className="w-4 h-4 text-amber-400" />
        ) : (
          <Moon className="w-4 h-4" />
        )}
      </button>

      {/* Palette Dropdown Trigger */}
      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        aria-label="Open appearance settings"
        aria-expanded={open}
        aria-haspopup="true"
        title="Appearance settings"
        className={`
          ${compact ? "h-9 px-2.5" : "h-10 px-3"}
          inline-flex items-center justify-center gap-2
          rounded-xl border
          border-slate-200 dark:border-slate-700
          glass-subtle
          hover:bg-slate-100 dark:hover:bg-slate-800
          text-slate-700 dark:text-slate-200
          transition-all duration-200
          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent
        `}
      >
        <span
          className="w-3 h-3 rounded-full border border-black/10 dark:border-white/20"
          style={{ backgroundColor: currentPalette.swatch }}
        />

        <Palette className="w-4 h-4" />

        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* Dropdown Panel */}
      {open && (
        <div
          className="
            absolute top-full right-0 mt-3
            w-[260px] max-w-[calc(100vw-2rem)]
            rounded-2xl
            border border-slate-200 dark:border-slate-700
            glass-panel
            shadow-2xl shadow-black/15
            p-4
            z-[9999]
            animate-in fade-in slide-in-from-top-2 duration-150
          "
        >
          {/* Theme Selection */}
          <div className="mb-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              {labelPrefix ? `${labelPrefix} mode` : "Appearance"}
            </p>

            <div className="grid grid-cols-2 gap-2">
              {[
                { id: "light", label: "Light", Icon: Sun },
                { id: "dark", label: "Dark", Icon: Moon },
              ].map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSetTheme(id)}
                  className={`
                    h-10 rounded-lg border
                    inline-flex items-center justify-center gap-2
                    text-xs font-semibold transition-all
                    ${
                      activeTheme === id
                        ? "border-accent bg-accent/10 text-accent-text"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }
                  `}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                  {activeTheme === id && (
                    <Check className="w-3.5 h-3.5" />
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-700 my-3" />

          {/* Color Palette */}
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              Color palette
            </p>

            <div className="grid grid-cols-2 gap-2">
              {COLOR_PALETTES.map((item) => {
                const selected = item.id === activePalette;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSetPalette(item.id)}
                    aria-pressed={selected}
                    className={`
                      h-10 px-2 rounded-lg border
                      flex items-center justify-between gap-2
                      text-xs font-medium transition-all
                      ${
                        selected
                          ? "border-accent bg-accent/10 text-accent-text"
                          : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      }
                    `}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: item.swatch }}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>

                    {selected && (
                      <Check className="w-3.5 h-3.5 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
