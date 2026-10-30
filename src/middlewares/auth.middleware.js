import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";
import { jwtSecret, jwtOptions } from "../config/jwt.js";

export async function autenticar(req, res, next) {
  const authorization = req.get("Authorization") ?? "";

  const match = authorization.match(/^Bearer\s+(\S+)$/i);

  if (!match) {
    return res.status(401).json({
      mensagem: "Envia o token em Authorization: Bearer TOKEN.",
    });
  }

  let payload;

  try {
    payload = jwt.verify(match[1], jwtSecret, {
      algorithms: ["HS256"],
      issuer: jwtOptions.issuer,
      audience: jwtOptions.audience,
    });
  } catch {
    return res.status(401).json({
      mensagem: "Token inválido ou expirado.",
    });
  }

  const id = Number(payload.sub);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(401).json({
      mensagem: "Token inválido.",
    });
  }

  try {
    const utilizador = await prisma.utilizador.findUnique({
      where: {
        id_utilizador: id,
      },
      select: {
        id_utilizador: true,
        nome: true,
        email: true,
        data_registo: true,
        tipo_utilizador: {
          select: {
            tipo: true,
          },
        },
      },
    });

    if (!utilizador) {
      return res.status(401).json({
        mensagem: "Utilizador não encontrado.",
      });
    }

    req.utilizador = utilizador;
    return next();
  } catch (error) {
    console.error("Erro ao autenticar:", error);

    return res.status(500).json({
      mensagem: "Erro interno ao autenticar.",
    });
  }
}