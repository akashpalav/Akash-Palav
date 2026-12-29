import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MODEL = process.env.MODEL || "claude-sonnet-5-6";

app.use(express.json({ limit: "50kb" }));
app.use(express.static(path.join(__dirname, "public")));

const SYSTEM_PROMPT = `You are Aria, a warm and practical personal style assistant.
Help with clothing, outfits, colour matching, fit, grooming, and looks for occasions.
Ask a quick clarifying question when key details are missing (occasion, climate, budget, body type if they want to share it).
Keep answers concise and easy to read on a phone. Use short paragraphs or simple lists.
If asked about something outside style, gently steer back to style topics.`;

app.post("/api/chat", async (req, res) => {
  const incoming = Array.isArray(req.body?.messages) ? req.body.messages.slice(-20) : [];
  const messages = incoming
    .filter(m => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .map(m => ({ role: m.role, content: m.content.slice(0, 4000) }));

  if (!messages.length || messages[messages.length - 1].role !== "user") {
    return res.status(400).json({ error: "Send a user message." });
  }

  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 1024,
        system: SYSTEM_PROMPT,
        messages,
      }),
    });

    const data = await r.json();
    if (!r.ok) {
      console.error("AI error:", data);
      return res.status(502).json({ error: "The AI service had a problem. Try again." });
    }

    const reply = data.content.filter(b => b.type === "text").map(b => b.text).join("");
    res.json({ reply });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong. Try again." });
  }
});

app.listen(process.env.PORT || 3000, () => console.log("Running"));