import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../lib/serverAuth";
import { connectDB } from "../../db/db";
import GitHubConnection from "../../model/githubConnection.model";
import { decryptGitHubToken, githubFetch, repositoryMetadata } from "../../../../lib/github";

async function connectionFor(userId) {
  await connectDB();
  const connection = await GitHubConnection.findOne({ userId }).select("+encryptedAccessToken").lean();
  if (!connection) return null;
  return { connection, token: decryptGitHubToken(connection.encryptedAccessToken) };
}

export async function GET(request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const found = await connectionFor(user.id);
    if (!found) return NextResponse.json({ connected: false, repositories: [] });
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q")?.trim().toLowerCase() || "";
    const repos = await githubFetch("/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member", { token: found.token });
    const filtered = repos.filter((repo) => !query || `${repo.full_name} ${repo.description || ""}`.toLowerCase().includes(query));
    return NextResponse.json({ connected: true, username: found.connection.username, repositories: filtered.map(repositoryMetadata) });
  } catch (error) {
    return NextResponse.json({ error: error.message || "Could not load GitHub repositories." }, { status: error.status || 502 });
  }
}

export async function DELETE(request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await connectDB();
  await GitHubConnection.deleteOne({ userId: user.id });
  return NextResponse.json({ ok: true });
}
