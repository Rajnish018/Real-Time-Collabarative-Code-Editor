import mongoose from "mongoose";

const githubConnectionSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    githubUserId: { type: String, required: true },
    username: { type: String, required: true },
    encryptedAccessToken: { type: String, required: true, select: false },
    scopes: { type: [String], default: [] },
  },
  { timestamps: true }
);

export default mongoose.models.GitHubConnection || mongoose.model("GitHubConnection", githubConnectionSchema);
