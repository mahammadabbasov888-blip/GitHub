import express from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || true }));
app.use(express.json({ limit: "2mb" }));
app.use("/api", rateLimit({ windowMs: 60_000, limit: 30 }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, app: "Blender AI", provider: process.env.AI_PROVIDER || "meshy",
    configured: Boolean(process.env.MESHY_API_KEY) });
});

/*
 * Meshy image-to-3D/text-to-3D is asynchronous. This starter endpoint
 * validates the request and reports configuration state. Provider calls
 * are intentionally isolated here so secrets never reach the browser.
 * Add the current Meshy endpoint/version for your account before enabling.
 */
app.post("/api/ai/text-to-3d", async (req, res) => {
  const prompt = String(req.body?.prompt || "").trim();
  if (!prompt || prompt.length > 1000) return res.status(400).json({ error: "Введите промт длиной до 1000 символов." });
  if (!process.env.MESHY_API_KEY) {
    return res.status(503).json({ error: "AI-провайдер не настроен. Добавьте MESHY_API_KEY в файл .env на сервере." });
  }
  return res.status(501).json({
    error: "Ключ найден, но адаптер Meshy ещё не подключён к выбранной версии API.",
    detail: "Для безопасного подключения нужна актуальная версия API и выбранный тариф Meshy."
  });
});

app.post("/api/ai/texture", async (req, res) => {
  const prompt = String(req.body?.prompt || "").trim();
  if (!prompt || prompt.length > 1000) return res.status(400).json({ error: "Введите описание текстуры." });
  return res.status(501).json({ error: "Подключите провайдера генерации изображений в серверном адаптере." });
});

app.listen(PORT, () => console.log(`Blender AI running at http://localhost:${PORT}`));