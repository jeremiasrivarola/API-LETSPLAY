import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import { prisma } from "../lib/prisma.js";
import { autenticar } from "../middlewares/auth.middleware.js";
import { jwtSecret, jwtOptions } from "../config/jwt.js";

const router = Router();

const utilizadorPublico = {
  id_utilizador: true,
  nome: true,
  email: true,
  data_registo: true,
  tipo_utilizador: {
    select: {
      tipo: true,
    },
  },
};

function normalizarEmail(email) {
  return email.trim().toLowerCase();
}

function emailValido(email) {
  return (
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

// POST /auth/register
router.post("/register", async (req, res) => {
  const { nome, email, palavra_passe } = req.body ?? {};

  if (
    typeof nome !== "string" ||
    typeof email !== "string" ||
    typeof palavra_passe !== "string"
  ) {
    return res.status(400).json({
      mensagem: "Nome, email e palavra_passe são obrigatórios.",
    });
  }

  const nomeLimpo = nome.trim();
  const emailLimpo = normalizarEmail(email);

  if (nomeLimpo.length < 2 || nomeLimpo.length > 150) {
    return res.status(400).json({
      mensagem: "O nome deve ter entre 2 e 150 caracteres.",
    });
  }

  if (!emailValido(emailLimpo)) {
    return res.status(400).json({
      mensagem: "Introduz um email válido.",
    });
  }

  if (
    palavra_passe.length < 8 ||
    Buffer.byteLength(palavra_passe, "utf8") > 72
  ) {
    return res.status(400).json({
      mensagem:
        "A palavra-passe deve ter pelo menos 8 caracteres e no máximo 72 bytes.",
    });
  }

  try {
    const existente = await prisma.utilizador.findUnique({
      where: {
        email: emailLimpo,
      },
      select: {
        id_utilizador: true,
      },
    });

    if (existente) {
      return res.status(409).json({
        mensagem: "Já existe uma conta com esse email.",
      });
    }

    const tipoJogador = await prisma.tipo_utilizador.findUnique({
      where: {
        tipo: "JOGADOR",
      },
    });

    if (!tipoJogador) {
      return res.status(500).json({
        mensagem: "O tipo JOGADOR não está configurado na base de dados.",
      });
    }

    const passwordHash = await bcrypt.hash(palavra_passe, 12);

    const utilizador = await prisma.utilizador.create({
      data: {
        nome: nomeLimpo,
        email: emailLimpo,
        palavra_passe: passwordHash,
        id_tipoutilizador: tipoJogador.id_tipoutilizador,
      },
      select: utilizadorPublico,
    });

    return res.status(201).json({
      mensagem: "Conta criada com sucesso!",
      utilizador,
    });
  } catch (error) {
    // Trata também dois registos simultâneos com o mesmo email.
    if (error.code === "P2002") {
      return res.status(409).json({
        mensagem: "Já existe uma conta com esse email.",
      });
    }

    console.error("Erro no registo:", error);

    return res.status(500).json({
      mensagem: "Não foi possível criar a conta.",
    });
  }
});

// POST /auth/login
router.post("/login", async (req, res) => {
  const { email, palavra_passe } = req.body ?? {};

  if (
    typeof email !== "string" ||
    typeof palavra_passe !== "string"
  ) {
    return res.status(400).json({
      mensagem: "Email e palavra_passe são obrigatórios.",
    });
  }

  const emailLimpo = normalizarEmail(email);

  if (
    !emailValido(emailLimpo) ||
    palavra_passe.length === 0 ||
    Buffer.byteLength(palavra_passe, "utf8") > 72
  ) {
    return res.status(400).json({
      mensagem: "Formato dos dados de login inválido.",
    });
  }

  try {
    const utilizador = await prisma.utilizador.findUnique({
      where: {
        email: emailLimpo,
      },
      select: {
        ...utilizadorPublico,
        palavra_passe: true,
      },
    });

    const passwordCorreta = utilizador
      ? await bcrypt.compare(palavra_passe, utilizador.palavra_passe)
      : false;

    if (!passwordCorreta) {
      return res.status(401).json({
        mensagem: "Email ou palavra-passe incorretos.",
      });
    }

    const token = jwt.sign({}, jwtSecret, {
      ...jwtOptions,
      subject: String(utilizador.id_utilizador),
    });

    const { palavra_passe: passwordHash, ...dadosPublicos } = utilizador;

    return res.status(200).json({
      mensagem: "Login realizado com sucesso!",
      token,
      utilizador: dadosPublicos,
    });
  } catch (error) {
    console.error("Erro no login:", error);

    return res.status(500).json({
      mensagem: "Não foi possível iniciar sessão.",
    });
  }
});

// GET /auth/me — apenas com token válido
router.get("/me", autenticar, (req, res) => {
  return res.status(200).json({
    utilizador: req.utilizador,
  });
});

export default router;