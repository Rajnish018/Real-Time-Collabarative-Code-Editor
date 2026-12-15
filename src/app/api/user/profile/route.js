import { NextResponse } from "next/server";
import { connectDB } from "../../db/db";
import User from "../../model/user.model";
import { getAuthenticatedUser, serializeUser } from "../../../../lib/serverAuth";
import { sanitizeString, VALIDATION_LIMITS } from "../../../../lib/validation";

export async function GET(request) {
  const authUser = await getAuthenticatedUser(request);
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ user: authUser });
}

export async function PATCH(request) {
  const authUser = await getAuthenticatedUser(request);
  if (!authUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const displayName = sanitizeString(
    body?.displayName ?? body?.name,
    VALIDATION_LIMITS.displayNameMaxLength,
    authUser.displayName || "Developer"
  );
  const role = sanitizeString(
    body?.role,
    VALIDATION_LIMITS.roleMaxLength,
    "Developer"
  );
  const bio = sanitizeString(body?.bio, VALIDATION_LIMITS.bioMaxLength, "");

  const parts = displayName.split(/\s+/);
  const firstName = parts[0] || authUser.firstName || "Developer";
  const lastName = parts.slice(1).join(" ");

  await connectDB();
  const updated = await User.findByIdAndUpdate(
    authUser.id,
    {
      $set: {
        displayName,
        firstName,
        lastName,
        role,
        bio,
      },
    },
    { new: true }
  ).lean();

  return NextResponse.json({ user: serializeUser(updated) });
}
