import mongoose from "mongoose";

const roomFileSchema = new mongoose.Schema(
  {
    fileId: { type: String, required: true },
    path: { type: String, required: true },
    kind: { type: String, enum: ["file", "folder"], default: "file" },
    content: { type: String, default: "" },
    language: { type: String, default: "javascript" },
    createdBy: { type: String, default: "" },
    lastEditedBy: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const roomMemberSchema = new mongoose.Schema(
  {
    uid: { type: String, required: true },
    name: { type: String, default: "Collaborator" },
    photoURL: { type: String, default: "" },
    color: { type: String, default: "#3b82f6" },
    isHost: { type: Boolean, default: false },
    activeFileId: { type: String, default: null },
    activeFilePath: { type: String, default: null },
    cursorLine: { type: Number, default: 1 },
    cursorColumn: { type: Number, default: 1 },
    selectionStartLine: { type: Number, default: 1 },
    selectionStartColumn: { type: Number, default: 1 },
    selectionEndLine: { type: Number, default: 1 },
    selectionEndColumn: { type: Number, default: 1 },
    joinedAt: { type: Date, default: Date.now },
    lastActiveAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const roomHistorySchema = new mongoose.Schema(
  {
    historyId: { type: String, required: true },
    fileId: { type: String, default: "" },
    filePath: { type: String, default: "" },
    code: { type: String, default: "" },
    language: { type: String, default: "javascript" },
    savedBy: { type: String, default: "" },
    savedByName: { type: String, default: "Collaborator" },
    savedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const roomSchema = new mongoose.Schema(
  {
    roomId: { type: String, required: true, unique: true, index: true },
    name: { type: String, default: "Collaborative Workspace" },
    ownerId: { type: String, required: true, index: true },
    ownerName: { type: String, default: "Host" },
    code: { type: String, default: "" },
    language: { type: String, default: "javascript" },
    template: { type: String, default: "react" },
    status: {
      type: String,
      enum: ["active", "paused", "disabled", "archived"],
      default: "active",
    },
    themeMode: { type: String, enum: ["light", "dark"], default: "dark" },
    themePalette: { type: String, default: "blue" },
    passwordHash: { type: String, default: "" },
    allowDownload: { type: Boolean, default: false },
    repository: {
      repositoryId: { type: String, default: "" },
      repositoryName: { type: String, default: "" },
      repositoryOwner: { type: String, default: "" },
      repositoryUrl: { type: String, default: "" },
      branch: { type: String, default: "" },
      commitSha: { type: String, default: "" },
      visibility: { type: String, default: "" },
      importedAt: { type: Date, default: null },
    },
    resumedFrom: { type: String },
    files: { type: [roomFileSchema], default: [] },
    members: { type: [roomMemberSchema], default: [] },
    roomHistory: { type: [roomHistorySchema], default: [] },
    disabledAt: Date,
  },
  { timestamps: true }
);

export default mongoose.models.Room || mongoose.model("Room", roomSchema);
