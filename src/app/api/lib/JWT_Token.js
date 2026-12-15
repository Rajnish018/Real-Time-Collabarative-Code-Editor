import jwt from "jsonwebtoken";

export function getJwtSecret() {
  return (
    process.env.JWT_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "codecollab-dev-jwt-secret"
  );
}

export function getJwtRefreshSecret() {
  return (
    process.env.JWT_REFRESH_SECRET ||
    process.env.JWT_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "codecollab-dev-refresh-secret"
  );
}

export const generateToken = (user) => {
  const userId = String(user._id || user.id);
  const accessToken = jwt.sign(
    {
      id: userId,
      uid: userId,
      email: user.email,
    },
    getJwtSecret(),
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "15m",
    }
  );

  const refreshToken = jwt.sign(
    {
      id: userId,
      uid: userId,
    },
    getJwtRefreshSecret(),
    {
      expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
    }
  );

  return { accessToken, refreshToken };
};

export const verifyAccessToken = (token) => {
  if (!token) return null;
  try {
    return jwt.verify(token, getJwtSecret());
  } catch {
    return null;
  }
};

export const verifyRefreshToken = (token) => {
  if (!token) return null;
  try {
    return jwt.verify(token, getJwtRefreshSecret());
  } catch {
    return null;
  }
};
