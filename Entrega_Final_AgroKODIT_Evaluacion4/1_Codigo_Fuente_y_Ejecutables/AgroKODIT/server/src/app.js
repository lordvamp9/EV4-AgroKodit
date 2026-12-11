import express from "express";
import cors from "cors";
import { api } from "./controllers/api.js";
import { errors } from "./middlewares/security.js";
import { pool } from "./config/db.js";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
export const app = express();
app.disable("x-powered-by");
if (process.env.VERCEL || process.env.TRUST_PROXY === "true")
  app.set("trust proxy", 1);
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "DELETE"],
  }),
  express.json({ limit: "32kb" }),
);
app.use((req, res, next) => {
  res.set({
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  });
  next();
});
app.get("/api/salud", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ estado: "Disponible" });
  } catch {
    res.status(503).json({ estado: "Sin conexión con PostgreSQL" });
  }
});
app.use("/api", api);
const frontend = fileURLToPath(new URL("../../client/dist/", import.meta.url));
if (!process.env.VERCEL && existsSync(frontend)) app.use(express.static(frontend));
app.use((req, res) => res.status(404).json({ error: "Recurso inexistente." }));
app.use(errors);
