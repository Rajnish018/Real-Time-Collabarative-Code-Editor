import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../../lib/serverAuth";
import { connectDB } from "../../../db/db";
import GitHubImportJob from "../../../model/githubImportJob.model";

export async function GET(request, context) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { jobId } = await context.params; await connectDB();
  const job = await GitHubImportJob.findOne({ jobId, ownerId: user.id }).lean();
  if (!job) return NextResponse.json({ error: "Import job not found." }, { status: 404 });
  return NextResponse.json({ job });
}

export async function DELETE(request, context) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { jobId } = await context.params; await connectDB();
  const result = await GitHubImportJob.updateOne({ jobId, ownerId: user.id, status: "running" }, { $set: { status: "cancelled", stage: "Cancelled" } });
  if (!result.modifiedCount) return NextResponse.json({ error: "Import can no longer be cancelled." }, { status: 409 });
  return NextResponse.json({ ok: true });
}
