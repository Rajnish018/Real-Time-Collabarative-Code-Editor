"use client";

import React, { useState } from "react";
import { getCollaboratorColor } from "../../lib/projectTemplates";

function getInitials(name) {
  const clean = String(name || "").trim();
  if (!clean) return "?";
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export default function CollaboratorAvatar({
  member,
  size = "sm",
  showTooltip = true,
  className = "",
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const color = member?.color || getCollaboratorColor(member?.uid);
  const name = member?.name || "Collaborator";
  const initials = getInitials(name);

  const sizeClass =
    size === "xs"
      ? "w-4 h-4 text-[9px]"
      : size === "md"
      ? "w-7 h-7 text-[11px]"
      : "w-5 h-5 text-[10px]";

  const locationHint = member?.activeFilePath
    ? `${name} · ${member.activeFilePath}${
        member.cursorLine ? ` (Ln ${member.cursorLine}, Col ${member.cursorColumn || 1})` : ""
      }`
    : name;

  const hasPhoto = Boolean(member?.photoURL) && !imgFailed;

  return (
    <span
      title={showTooltip ? locationHint : undefined}
      style={{
        borderColor: color,
        backgroundColor: hasPhoto ? "#0f172a" : color,
      }}
      className={`relative inline-flex items-center justify-center rounded-full border-2 font-semibold text-white overflow-hidden shrink-0 select-none ${sizeClass} ${className}`}
    >
      {hasPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={member.photoURL}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{initials}</span>
      )}
    </span>
  );
}
