import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../../../../lib/serverAuth";
import { connectDB } from "../../../../../db/db";
import GitHubConnection from "../../../../../model/githubConnection.model";
import { decryptGitHubToken, githubFetch } from "../../../../../../../lib/github";

export async function GET(request, context) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { owner, repo } = await context.params;
  if (!/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(repo)) return NextResponse.json({ error: "Invalid repository." }, { status: 400 });
  try {
    await connectDB();
    const connection = await GitHubConnection.findOne({ userId: user.id }).select("+encryptedAccessToken").lean();
    const token = connection ? decryptGitHubToken(connection.encryptedAccessToken) : undefined;
    const branches = await githubFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches?per_page=100`, { token });
    return NextResponse.json({ branches: branches.map((branch) => ({ name: branch.name, commitSha: branch.commit?.sha || "" })) });
  } catch (error) {
    return NextResponse.json({ error: error.message || "Could not load branches." }, { status: error.status || 502 });
  }
}
