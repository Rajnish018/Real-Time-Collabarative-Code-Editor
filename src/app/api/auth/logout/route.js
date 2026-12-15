import { NextResponse } from "next/server";
import { connectDB } from "../../db/db.js";
import User from "../../model/user.model.js";
import { getAuthenticatedUser } from "../../../../lib/serverAuth";

export async function POST(req) {
  try {
    await connectDB();
    const currentUser = await getAuthenticatedUser(req);
    if (currentUser?.id) {
      await User.findByIdAndUpdate(currentUser.id, { refreshToken: "" }).catch(
        () => {}
      );
    }

    const response = NextResponse.json(
      { message: "Logged out successfully" },
      { status: 200 }
    );

    response.cookies.set("accessToken", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      expires: new Date(0),
      path: "/",
    });

    response.cookies.set("refreshToken", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      expires: new Date(0),
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("Logout Error:", error);
    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 }
    );
  }
}
