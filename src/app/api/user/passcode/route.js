import { NextResponse } from "next/server";
import { connectDB } from "../../db/db";
import User from "../../model/user.model";
import { getAuthenticatedUser, serializeUser } from "../../../../lib/serverAuth";
import { VALIDATION_LIMITS } from "../../../../lib/validation";
import {
  hashSecretServer,
  verifySecretServer,
} from "../../../../lib/serverRoomPassword";

export async function POST(request) {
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

  const currentPasscode = String(body?.currentPasscode || "").trim();
  const newPasscode = String(body?.newPasscode || "").trim();

  if (
    newPasscode.length < VALIDATION_LIMITS.passwordMinLength ||
    newPasscode.length > VALIDATION_LIMITS.passwordMaxLength
  ) {
    return NextResponse.json(
      {
        error: `Password must be between ${VALIDATION_LIMITS.passwordMinLength} and ${VALIDATION_LIMITS.passwordMaxLength} characters.`,
      },
      { status: 400 }
    );
  }

  await connectDB();
  const userDoc = await User.findById(authUser.id);
  if (!userDoc) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (userDoc.passcodeHash) {
    const valid = await verifySecretServer(currentPasscode, userDoc.passcodeHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Current workspace password is incorrect." },
        { status: 400 }
      );
    }
  }

  userDoc.passcodeHash = hashSecretServer(newPasscode);
  userDoc.passcodeUpdatedAt = new Date();
  await userDoc.save();

  return NextResponse.json({
    ok: true,
    user: serializeUser(userDoc),
  });
}
