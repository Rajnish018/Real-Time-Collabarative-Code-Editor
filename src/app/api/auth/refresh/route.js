import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { connectDB } from "../../db/db.js";
import User from "../../model/user.model.js";
import { generateToken, verifyRefreshToken } from "../../lib/JWT_Token.js";
import { serializeUser } from "../../../../lib/serverAuth";

export async function POST() {
  try {
    const connected = await connectDB();
    if (!connected) {
      return NextResponse.json(
        { message: "Database connection unavailable" },
        { status: 503 }
      );
    }

    const cookieStore = await cookies();
    const refreshToken = cookieStore.get("refreshToken")?.value;

    if (!refreshToken) {
      return NextResponse.json(
        { message: "No refresh token provided" },
        { status: 401 }
      );
    }

    const decoded = verifyRefreshToken(refreshToken);
    if (!decoded?.id) {
      return NextResponse.json(
        { message: "Invalid or expired refresh token" },
        { status: 403 }
      );
    }

    const user = await User.findById(decoded.id);
    if (!user) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }

    const { accessToken: newAccessToken, refreshToken: newRefreshToken } =
      generateToken(user);

    user.refreshToken = await bcrypt.hash(newRefreshToken, 10);
    await user.save({ validateBeforeSave: false });

    const response = NextResponse.json({
      message: "New access token issued",
      accessToken: newAccessToken,
      user: serializeUser(user),
    });

    response.cookies.set("accessToken", newAccessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 15 * 60,
    });

    response.cookies.set("refreshToken", newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });

    return response;
  } catch (error) {
    console.error("Error in refresh route:", error);
    return NextResponse.json(
      { message: "Invalid or expired refresh token" },
      { status: 403 }
    );
  }
}
