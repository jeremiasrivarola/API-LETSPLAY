import "dotenv/config";
import express from "express";
import cors from "cors";
import { prisma } from "./lib/prisma.js";
import authRoutes from "./routes/auth.routes.js";

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.use(cors());
app.use(express.json());
app.use("/auth", authRoutes);

// Confirmar que o servidor está a funcionar
app.get("/", (_req, res) => {
  res.json({
    mensagem: "API LetsPlay a funcionar!",
  });
});

// Testar a ligação à base de dados
app.get("/health/db", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      ok: true,
      mensagem: "Ligação à base de dados estabelecida!",
    });
  } catch (error) {
    console.error("Erro na ligação à base de dados:", error);

    res.status(500).json({
      ok: false,
      mensagem: "Não foi possível ligar à base de dados.",
    });
  }
});

// Consultar os tipos de utilizador
app.get("/tipos-utilizador", async (_req, res) => {
  try {
    const tipos = await prisma.tipo_utilizador.findMany({
      orderBy: {
        id_tipoutilizador: "asc",
      },
    });

    res.status(200).json(tipos);
  } catch (error) {
    console.error("Erro ao consultar tipos de utilizador:", error);

    res.status(500).json({
      mensagem: "Não foi possível consultar os tipos de utilizador.",
    });
  }
});

app.listen(port, () => {
  console.log(`API disponível em http://localhost:${port}`);
});