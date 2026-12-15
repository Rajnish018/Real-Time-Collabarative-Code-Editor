import mongoose from "mongoose";

mongoose.set("bufferCommands", false);

const globalForMongo = globalThis;
if (!globalForMongo.__mongoConnCache) {
  globalForMongo.__mongoConnCache = { conn: null, promise: null };
}

export const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return true;
  }

  const MONGODB_URL = process.env.MONGODB_URL;
  if (!MONGODB_URL) {
    console.error("[MongoDB] MONGODB_URL is not configured in environment.");
    return false;
  }

  const cache = globalForMongo.__mongoConnCache;

  try {
    if (!cache.promise) {
      cache.promise = mongoose
        .connect(MONGODB_URL, {
          serverSelectionTimeoutMS: 5000,
        })
        .then((m) => {
          console.log("MongoDB connected successfully:", m.connection.host);
          return m;
        })
        .catch((err) => {
          cache.promise = null;
          throw err;
        });
    }

    cache.conn = await cache.promise;
    return true;
  } catch (error) {
    console.error("[MongoDB] Connection failed:", error.message);
    return false;
  }
};
