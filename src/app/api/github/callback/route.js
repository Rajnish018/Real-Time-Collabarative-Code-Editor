import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAuthenticatedUser } from "../../../../lib/serverAuth";
import { connectDB } from "../../db/db";
import GitHubConnection from "../../model/githubConnection.model";
import { encryptGitHubToken, githubFetch } from "../../../../lib/github";

export async function GET(request) {
  const redirect = new URL("/dashboard?github=error", request.url);
  const user = await getAuthenticatedUser(request);
  const { searchParams } = new URL(request.url);
  const state = searchParams.get("state") || "";
  const code = searchParams.get("code") || "";
  const cookieStore = await cookies();
  const expectedState = cookieStore.get("github_import_state")?.value;
  if (!user || !code || !expectedState || !cryptoSafeEqual(state, expectedState)) {
    return clearState(NextResponse.redirect(redirect));
  }
  try {
    const callback = new URL("/api/github/callback", request.url).toString();
    const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ client_id: process.env.GITHUB_CLIENT_ID, client_secret: process.env.GITHUB_CLIENT_SECRET, code, redirect_uri: callback }),
      cache: "no-store",
    });
    const tokenData = await tokenResponse.json();
    if (!tokenResponse.ok || !tokenData.access_token) throw new Error(tokenData.error_description || "GitHub authorization failed.");
    const profile = await githubFetch("/user", { token: tokenData.access_token });
    await connectDB();
    await GitHubConnection.findOneAndUpdate(
      { userId: user.id },
      { userId: user.id, githubUserId: String(profile.id), username: profile.login, encryptedAccessToken: encryptGitHubToken(tokenData.access_token), scopes: String(tokenData.scope || "").split(",").filter(Boolean) },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    return clearState(NextResponse.redirect(new URL("/dashboard?github=connected", request.url)));
  } catch {
    return clearState(NextResponse.redirect(redirect));
  }
}

function cryptoSafeEqual(a, b) {
  const first = Buffer.from(String(a)); const second = Buffer.from(String(b));
  return first.length === second.length && crypto.timingSafeEqual(first, second);
}
function clearState(response) { response.cookies.set("github_import_state", "", { httpOnly: true, path: "/", maxAge: 0 }); return response; }
