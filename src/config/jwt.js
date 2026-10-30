import "dotenv/config";

export const jwtSecret = process.env.JWT_SECRET;

if (!jwtSecret?.trim()) {
  throw new Error("Falta configurar JWT_SECRET no ficheiro .env.");
}

export const jwtOptions = {
  algorithm: "HS256",
  expiresIn: "1h",
  issuer: "letsplay-api",
  audience: "letsplay",
};