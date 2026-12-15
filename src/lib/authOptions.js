import GoogleProvider from "next-auth/providers/google";
import GitHubProvider from "next-auth/providers/github";
import { connectDB } from "../app/api/db/db";
import User from "../app/api/model/user.model";

const providers = [];

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  providers.push(
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    })
  );
}

if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
  providers.push(
    GitHubProvider({
      clientId: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
    })
  );
}

export const authOptions = {
  providers,
  session: {
    strategy: "jwt",
  },
  secret:
    process.env.NEXTAUTH_SECRET ||
    process.env.JWT_SECRET ||
    "codecollab-dev-nextauth-secret",
  pages: {
    signIn: "/auth/login",
  },
  callbacks: {
    async signIn({ user, account }) {
      if (!user?.email) return false;
      const connected = await connectDB();
      if (!connected) return false;

      const email = user.email.toLowerCase().trim();
      const fullName = (user.name || email.split("@")[0] || "Developer").trim();
      const parts = fullName.split(/\s+/);
      const firstName = parts[0] || "Developer";
      const lastName = parts.slice(1).join(" ") || "";

      let existingUser = await User.findOne({ email });
      if (!existingUser) {
        existingUser = await User.create({
          firstName,
          lastName,
          displayName: fullName,
          email,
          provider: account?.provider === "github" ? "github" : "google",
          providerId: account?.providerAccountId || "",
          photoURL: user.image || "",
          role: "Developer",
          bio: "",
          agreeToTerms: true,
        });
      } else {
        const updates = {};
        if (!existingUser.displayName) updates.displayName = fullName;
        if (!existingUser.photoURL && user.image) updates.photoURL = user.image;
        if (existingUser.provider === "local" && account?.provider) {
          updates.providerId = account.providerAccountId || existingUser.providerId;
        }
        if (Object.keys(updates).length > 0) {
          await User.updateOne({ _id: existingUser._id }, { $set: updates });
        }
      }

      user.id = existingUser._id.toString();
      return true;
    },
    async jwt({ token, user }) {
      if (user?.id) {
        token.userId = user.id;
      } else if (!token.userId && token.email) {
        const connected = await connectDB();
        if (connected) {
          const dbUser = await User.findOne({
            email: token.email.toLowerCase(),
          })
            .select("_id")
            .lean();
          if (dbUser?._id) {
            token.userId = dbUser._id.toString();
          }
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session?.user && token?.userId) {
        session.user.id = token.userId;
        session.user.uid = token.userId;
      }
      return session;
    },
  },
};
