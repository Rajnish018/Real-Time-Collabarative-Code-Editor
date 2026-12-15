import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectDB } from "../../db/db";
import User from "../../model/user.model";
import { generateToken } from "../../lib/JWT_Token.js";
import { serializeUser } from "../../../../lib/serverAuth";

export async function POST(req) {
  try {
    const { email, password } = await req.json();
    const cleanEmail = typeof email === "string" ? email.toLowerCase().trim() : "";

    if (!cleanEmail || !password) {
      return NextResponse.json(
        { message: "Email and password are required" },
        { status: 400 }
      );
    }

    const connected = await connectDB();
    if (!connected) {
      return NextResponse.json(
        { message: "Database connection unavailable" },
        { status: 503 }
      );
    }

    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }

    if (!user.password) {
      return NextResponse.json(
        {
          message: `This account uses ${user.provider} sign-in. Please continue with ${user.provider}.`,
        },
        { status: 400 }
      );
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return NextResponse.json({ message: "Invalid password" }, { status: 401 });
    }

    const { accessToken, refreshToken } = generateToken(user);
    user.refreshToken = await bcrypt.hash(refreshToken, 10);
    await user.save({ validateBeforeSave: false });

    const response = NextResponse.json(
      {
        message: "Login successful",
        accessToken,
        user: serializeUser(user),
      },
      { status: 200 }
    );

    response.cookies.set("accessToken", accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 15 * 60,
    });

    response.cookies.set("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });

    return response;
  } catch (error) {
    console.error("Error during login:", error);
    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 }
    );
  }
}
