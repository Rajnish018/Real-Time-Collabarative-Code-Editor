import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectDB } from "../../db/db";
import User from "../../model/user.model";
import { generateToken } from "../../lib/JWT_Token.js";
import { serializeUser } from "../../../../lib/serverAuth";

export async function POST(req) {
  try {
    const {
      firstName,
      lastName = "",
      email,
      password,
      confirmPassword,
      agreeToTerms = true,
    } = await req.json();

    const cleanFirst = typeof firstName === "string" ? firstName.trim() : "";
    const cleanLast = typeof lastName === "string" ? lastName.trim() : "";
    const cleanEmail = typeof email === "string" ? email.toLowerCase().trim() : "";

    if (!cleanFirst || !cleanEmail || !password || !confirmPassword) {
      return NextResponse.json(
        { message: "All required fields must be filled" },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { message: "Password must be at least 6 characters" },
        { status: 400 }
      );
    }

    if (password !== confirmPassword) {
      return NextResponse.json(
        { message: "Passwords do not match" },
        { status: 400 }
      );
    }

    if (!agreeToTerms) {
      return NextResponse.json(
        { message: "You must agree to the terms and conditions" },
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

    const existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) {
      return NextResponse.json(
        { message: "User already exists" },
        { status: 409 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const displayName = [cleanFirst, cleanLast].filter(Boolean).join(" ").trim();

    const newUser = await User.create({
      firstName: cleanFirst,
      lastName: cleanLast,
      displayName,
      email: cleanEmail,
      password: hashedPassword,
      agreeToTerms: Boolean(agreeToTerms),
      provider: "local",
      role: "Developer",
      bio: "",
    });

    const { accessToken, refreshToken } = generateToken(newUser);
    newUser.refreshToken = await bcrypt.hash(refreshToken, 10);
    await newUser.save({ validateBeforeSave: false });

    const response = NextResponse.json(
      {
        message: "User created successfully",
        user: serializeUser(newUser),
        accessToken,
      },
      { status: 201 }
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
    console.error("Error during signup:", error);
    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 }
    );
  }
}
