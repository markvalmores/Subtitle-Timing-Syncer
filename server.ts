import express from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));

  // Initialize Gemini Client
  const ai = process.env.GEMINI_API_KEY
    ? new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      })
    : null;

  // Endpoint to get raw or parsed subtitles
  app.get("/api/subtitles", (req, res) => {
    try {
      const srtPath = path.join(process.cwd(), "BTSFire.srt");
      if (fs.existsSync(srtPath)) {
        const content = fs.readFileSync(srtPath, "utf-8");
        res.json({ srt: content });
      } else {
        res.status(404).json({ error: "BTSFire.srt not found on server" });
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Endpoint to save subtitles
  app.post("/api/subtitles", (req, res) => {
    try {
      const { srt } = req.body;
      if (!srt) {
        return res.status(400).json({ error: "SRT content is required" });
      }

      const srtPath = path.join(process.cwd(), "BTSFire.srt");
      fs.writeFileSync(srtPath, srt, "utf-8");
      res.json({ success: true, message: "BTSFire.srt successfully saved on server!" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Gemini-powered Subtitle Polish and Alignment Assist
  app.post("/api/gemini/polish", async (req, res) => {
    try {
      if (!ai) {
        return res.status(503).json({
          error: "Gemini API key is not configured in the developer environment. Please set it in Settings > Secrets."
        });
      }

      const { text, instruction } = req.body;
      if (!text) {
        return res.status(400).json({ error: "Text content is required" });
      }

      const prompt = `
You are an expert subtitle editor and language specialist.
Your task is to refine/polish the following text based on the user's specific instruction.
The text is a phonetic/funny english "misheard lyrics" subtitle from BTS's song "FIRE".

Current text: "${text}"
Instruction: "${instruction || "Correct spelling and format"}"

Rules:
1. Maintain the "funny misheard lyrics" or phonetic comedic vibe unless explicitly asked to translate/change to standard English or standard Korean.
2. If translating to Romanized Korean or standard English translation, do it accurately according to the original BTS FIRE song.
3. Keep the output highly concise, directly returning only the refined subtitle text line. No explanations, no markdown styling around the text, just the text.
`;

      const response = await ai.models.generateContent({
        model: "gemini-3.7-flash",
        contents: prompt,
      });

      const polishedText = response.text ? response.text.trim().replace(/^"|"$/g, '') : text;
      res.json({ polishedText });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Vite integration
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT} (${process.env.NODE_ENV || 'development'} mode)`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
