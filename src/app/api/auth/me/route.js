import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { connectDB } from "../../db/db";
import User from "../../model/user.model";
import { generateToken, verifyRefreshToken } from "../../lib/JWT_Token";
import { getAuthenticatedUser, serializeUser } from "../../../../lib/serverAuth";

export async function GET(request) {
  const oauthProviders = {
    google: Boolean(
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ),
    github: Boolean(
      process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET
    ),
  };

  try {
    let user = await getAuthenticatedUser(request);
    let refreshedAccessToken = null;

    if (!user) {
      const cookieStore = await cookies();
      const refreshToken = cookieStore.get("refreshToken")?.value;
      if (refreshToken) {
        const decoded = verifyRefreshToken(refreshToken);
        if (decoded?.id) {
          await connectDB();
          const dbUser = await User.findById(decoded.id);
          if (dbUser) {
            const tokens = generateToken(dbUser);
            refreshedAccessToken = tokens.accessToken;
            user = serializeUser(dbUser);
          }
        }
      }
    }

    const response = NextResponse.json({
      user: user || null,
      oauthProviders,
      ...(refreshedAccessToken ? { accessToken: refreshedAccessToken } : {}),
    });

    if (refreshedAccessToken) {
      response.cookies.set("accessToken", refreshedAccessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 15 * 60,
      });
    }

    return response;
  } catch (err) {
    console.error("Error in /api/auth/me:", err);
    return NextResponse.json({ user: null, oauthProviders }, { status: 200 });
  }
}
