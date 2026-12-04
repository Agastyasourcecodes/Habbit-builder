import jwt from "jsonwebtoken";

export const validateAuthConfig = (env = process.env) => {
  if (!env.JWT_SECRET?.trim()) {
    throw new Error("JWT_SECRET is required. Set it in the Render service environment before starting the server.");
  }

  try {
    jwt.sign({ configCheck: true }, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN || "7d",
    });
  } catch {
    throw new Error("Invalid JWT configuration. Check JWT_SECRET and JWT_EXPIRES_IN (for example, 7d).");
  }
};
