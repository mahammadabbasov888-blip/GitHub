const MODEL = "gemini-2.5-flash-image";
const ALLOWED_ORIGINS = ["*"]; // For a public launch, replace * with your exact GitHub Pages origin.

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = ALLOWED_ORIGINS.includes("*") || ALLOWED_ORIGINS.includes(origin);
    const cors = {
      "Access-Control-Allow-Origin": allowed ? (ALLOWED_ORIGINS.includes("*") ? "*" : origin) : "null",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (request.method !== "POST") return json({ error: "Используй POST-запрос." }, 405, cors);
    if (!allowed) return json({ error: "Origin не разрешён." }, 403, cors);
    if (!env.GEMINI_API_KEY) return json({ error: "На сервере не задан GEMINI_API_KEY." }, 500, cors);

    try {
      const body = await request.json();
      const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
      const aspectRatio = ["1:1", "9:16", "16:9", "4:3"].includes(body.aspectRatio) ? body.aspectRatio : "1:1";
      if (!prompt) return json({ error: "Добавь описание изображения." }, 400, cors);
      if (prompt.length > 4000) return json({ error: "Описание слишком длинное (максимум 4000 символов)." }, 400, cors);

      const apiResponse = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseModalities: ["IMAGE", "TEXT"],
              imageConfig: { aspectRatio }
            }
          })
        }
      );
      const result = await apiResponse.json();
      if (!apiResponse.ok) {
        const message = result?.error?.message || "Gemini API вернул ошибку.";
        return json({ error: message }, apiResponse.status, cors);
      }
      const parts = result?.candidates?.[0]?.content?.parts || [];
      const imagePart = parts.find(part => part.inlineData?.data);
      if (!imagePart) {
        const message = parts.find(part => part.text)?.text || "Модель не вернула изображение. Попробуй другой промпт.";
        return json({ error: message }, 502, cors);
      }
      const mimeType = imagePart.inlineData.mimeType || "image/png";
      return json({ image: `data:${mimeType};base64,${imagePart.inlineData.data}` }, 200, cors);
    } catch (error) {
      return json({ error: error.message || "Внутренняя ошибка сервера." }, 500, cors);
    }
  }
};

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers }
  });
}