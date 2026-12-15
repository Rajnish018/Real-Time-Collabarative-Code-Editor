import mongoose from "mongoose";

const githubImportJobSchema = new mongoose.Schema(
  {
    jobId: { type: String, required: true, unique: true, index: true },
    ownerId: { type: String, required: true, index: true },
    status: { type: String, enum: ["running", "completed", "failed", "cancelled"], default: "running" },
    stage: { type: String, default: "Validating repository" },
    progress: { type: Number, default: 0 },
    filesDownloaded: { type: Number, default: 0 },
    totalFiles: { type: Number, default: 0 },
    roomId: { type: String, default: "" },
    error: { type: String, default: "" },
  },
  { timestamps: true }
);

export default mongoose.models.GitHubImportJob || mongoose.model("GitHubImportJob", githubImportJobSchema);
