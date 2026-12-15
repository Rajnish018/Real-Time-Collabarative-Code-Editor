import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: true,
      trim: true,
    },
    lastName: {
      type: String,
      default: "",
      trim: true,
    },
    displayName: {
      type: String,
      trim: true,
      default: "",
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: function () {
        return this.provider === "local";
      },
    },
    provider: {
      type: String,
      enum: ["local", "google", "github"],
      default: "local",
    },
    providerId: {
      type: String,
      default: "",
    },
    photoURL: {
      type: String,
      default: "",
    },
    role: {
      type: String,
      default: "Developer",
    },
    bio: {
      type: String,
      default: "",
    },
    passcodeHash: {
      type: String,
      default: "",
    },
    passcodeUpdatedAt: {
      type: Date,
      default: null,
    },
    joinedRooms: {
      type: [String],
      default: [],
    },
    agreeToTerms: {
      type: Boolean,
      default: true,
    },
    refreshToken: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model("User", userSchema);
