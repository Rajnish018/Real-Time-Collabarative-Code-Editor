
"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Search,
  X,
  Sparkles,
  Code2,
  LayoutGrid,
  SlidersHorizontal,
} from "lucide-react";

import {
  PROJECT_TEMPLATES,
  TEMPLATE_CATEGORIES,
} from "../../lib/projectTemplates";

import TemplateCard from "./TemplateCard";

const COMPACT_LIMIT = 6;

export default function TemplateLibrary({
  compact = false,
  onLaunchTemplate,
  onViewAll,
}) {
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const allTemplates = useMemo(
    () => Object.values(PROJECT_TEMPLATES),
    []
  );

  const filteredTemplates = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return allTemplates.filter((template) => {
      const matchesCategory =
        selectedCategory === "all" ||
        template.category === selectedCategory;

      const searchableText = [
        template.name,
        template.title,
        template.description,
        template.id,
        template.category,
        ...(Array.isArray(template.tags) ? template.tags : []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        matchesCategory &&
        (!query || searchableText.includes(query))
      );
    });
  }, [allTemplates, selectedCategory, searchQuery]);

  const visibleTemplates = useMemo(
    () =>
      compact
        ? filteredTemplates.slice(0, COMPACT_LIMIT)
        : filteredTemplates,
    [compact, filteredTemplates]
  );

  const remainingCount = Math.max(
    0,
    filteredTemplates.length - visibleTemplates.length
  );

  const hasFilters =
    selectedCategory !== "all" || searchQuery.trim() !== "";

  const resetFilters = () => {
    setSelectedCategory("all");
    setSearchQuery("");
  };

  return (
    <section className="w-full space-y-5">

      {/* Section Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10 text-accent-text">
              <Code2 size={19} />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                  {compact ? "Start a workspace" : "Workspace templates"}
                </h2>

                {/* <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                  {allTemplates.length} available
                </span> */}
              </div>

              <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Choose a template and start building your next project.
              </p>
            </div>
          </div>
        </div>

        {compact && onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="group inline-flex shrink-0 items-center gap-2 self-start rounded-lg px-3 py-2 text-sm font-semibold text-accent-text transition hover:bg-accent/10"
          >
            View all templates
            <ArrowRight
              size={15}
              className="transition-transform group-hover:translate-x-1"
            />
          </button>
        )}
      </div>

      {/* Search and Category Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">

        {/* Search */}
        <div className="relative w-full lg:max-w-[320px]">
          <Search
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />

          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search templates..."
            aria-label="Search templates"
            className="
              h-10 w-full rounded-xl border
              border-slate-200/80 bg-white/80
              pl-10 pr-10 text-sm
              text-slate-900 placeholder:text-slate-400
              outline-none transition-all
              focus:border-accent/50 focus:ring-4 focus:ring-accent/10
              dark:border-slate-800 dark:bg-slate-900/70
              dark:text-white
            "
          />

          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Categories */}
        <div className="flex min-w-0 items-center gap-2">
          <SlidersHorizontal
            size={15}
            className="shrink-0 text-slate-400"
          />

          <div
            role="tablist"
            aria-label="Template categories"
            className="flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-slate-200/80 bg-slate-100/70 p-1 dark:border-slate-800 dark:bg-slate-900/70"
          >
            {TEMPLATE_CATEGORIES.map((category) => {
              const active = selectedCategory === category.id;

              const count =
                category.id === "all"
                  ? allTemplates.length
                  : allTemplates.filter(
                      (template) =>
                        template.category === category.id
                    ).length;

              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(category.id)}
                  className={`
                    inline-flex shrink-0 items-center gap-1.5
                    rounded-lg px-3 py-2
                    text-xs font-semibold whitespace-nowrap
                    transition-all duration-200
                    ${
                      active
                        ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white"
                        : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    }
                  `}
                >
                  {category.label}

                  <span
                    className={`text-[10px] tabular-nums ${
                      active
                        ? "text-accent-text"
                        : "text-slate-400"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Results Information */}
      <div className="flex items-center justify-between border-b border-slate-200/70 pb-3 dark:border-slate-800">
        {/* <div className="flex items-center gap-2"> */}
          {/* <LayoutGrid size={15} className="text-accent-text" /> */}

          {/* <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {searchQuery
              ? "Search results"
              : selectedCategory === "all"
                ? "Explore workspaces"
                : TEMPLATE_CATEGORIES.find(
                    (category) => category.id === selectedCategory
                  )?.label || "Templates"}
          </span> */}

          {/* <span className="text-xs text-slate-400">
            ({filteredTemplates.length})
          </span> */}
        {/* </div> */}

        {hasFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 text-xs font-medium text-accent-text hover:underline"
          >
            <X size={12} />
            Clear filters
          </button>
        )}
      </div>

      {/* Template Grid */}
      {visibleTemplates.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visibleTemplates.map((template) => (
            <TemplateCard
              key={template.id}
              template={template}
              onLaunch={onLaunchTemplate}
            />
          ))}
        </div>
      ) : (
        /* Empty State */
        <div className="flex min-h-[210px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/50 px-5 py-10 text-center dark:border-slate-700 dark:bg-slate-900/30">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10 text-accent-text">
            <Sparkles size={22} />
          </div>

          <h3 className="mt-4 text-sm font-bold text-slate-900 dark:text-white">
            No templates found
          </h3>

          <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Try another search or select a different category.
          </p>

          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 rounded-lg bg-accent/10 px-4 py-2 text-xs font-semibold text-accent-text transition hover:bg-accent/20"
          >
            Show all templates
          </button>
        </div>
      )}

      {/* Remaining Templates */}
      {compact && remainingCount > 0 && onViewAll && (
        <button
          type="button"
          onClick={onViewAll}
          className="
            group flex w-full items-center justify-center gap-2
            rounded-xl border border-dashed
            border-slate-300/80 px-4 py-3
            text-sm font-semibold text-slate-600
            transition-all hover:border-accent/50
            hover:bg-accent/5 hover:text-accent-text
            dark:border-slate-700 dark:text-slate-300
          "
        >
          Explore {remainingCount} more templates
          <ArrowRight
            size={15}
            className="transition-transform group-hover:translate-x-1"
          />
        </button>
      )}
    </section>
  );
}
