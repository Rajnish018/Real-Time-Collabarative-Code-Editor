import { cookies } from "next/headers";
import { getServerSession } from "next-auth";
import { authOptions } from "./authOptions";
import { connectDB } from "../app/api/db/db";
import User from "../app/api/model/user.model";
import { verifyAccessToken } from "../app/api/lib/JWT_Token";

export function serializeUser(userDoc) {
  if (!userDoc) return null;
  const id = String(userDoc._id || userDoc.id || userDoc.uid);
  const displayName =
    userDoc.displayName ||
    [userDoc.firstName, userDoc.lastName].filter(Boolean).join(" ").trim() ||
    userDoc.email?.split("@")[0] ||
    "Developer";

  return {
    id,
    uid: id,
    email: userDoc.email || "",
    firstName: userDoc.firstName || "",
    lastName: userDoc.lastName || "",
    displayName,
    photoURL: userDoc.photoURL || "",
    role: userDoc.role || "Developer",
    bio: userDoc.bio || "",
    provider: userDoc.provider || "local",
    hasPasscode: Boolean(userDoc.passcodeHash),
    passcodeUpdatedAt: userDoc.passcodeUpdatedAt
      ? new Date(userDoc.passcodeUpdatedAt).toISOString()
      : null,
    joinedRooms: Array.isArray(userDoc.joinedRooms) ? userDoc.joinedRooms : [],
  };
}

export async function getAuthenticatedUser(request) {
  const connected = await connectDB();
  if (!connected) return null;

  let userId = null;

  // 1. Check Authorization: Bearer <token>
  const authHeader = request?.headers?.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (match) {
    const decoded = verifyAccessToken(match[1].trim());
    if (decoded?.id || decoded?.uid) {
      userId = String(decoded.id || decoded.uid);
    }
  }

  // 2. Check accessToken cookie
  if (!userId) {
    try {
      const cookieStore = await cookies();
      const cookieToken = cookieStore.get("accessToken")?.value;
      if (cookieToken) {
        const decoded = verifyAccessToken(cookieToken);
        if (decoded?.id || decoded?.uid) {
          userId = String(decoded.id || decoded.uid);
        }
      }
    } catch {
      // ignore outside request context
    }
  }

  // 3. Check NextAuth session (Google / GitHub OAuth)
  if (!userId) {
    try {
      const session = await getServerSession(authOptions);
      if (session?.user?.id || session?.user?.uid) {
        userId = String(session.user.id || session.user.uid);
      } else if (session?.user?.email) {
        const byEmail = await User.findOne({
          email: session.user.email.toLowerCase(),
        }).lean();
        if (byEmail) return serializeUser(byEmail);
      }
    } catch {
      // ignore session lookup failure
    }
  }

  if (!userId) return null;

  try {
    const userDoc = await User.findById(userId).lean();
    return serializeUser(userDoc);
  } catch {
    return null;
  }
}
