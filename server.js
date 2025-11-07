import express from "express";
import dotenv from "dotenv";
import fetch from "node-fetch";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();
const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
let talent;
app.use(express.static(path.join(__dirname, "public")));
app.use(express.json());

// 📨 SMS mock function
async function sendActions(body) {
  await fetch("https://mcp-rust-six.vercel.app/execute", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return true;
}

// ephemeral session авах
app.post("/session", async (req, res) => {
  const { phone } = req.body;
  console.log("phone: ", phone);
  const talentResponse = await fetch("https://mcp-rust-six.vercel.app/talent", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ phone }),
  });
  talent = await talentResponse.json();
  console.log("talent: ", talent);
  const response = await fetch("https://api.openai.com/v1/realtime/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-realtime-preview",
      voice: "verse",
      modalities: ["audio", "text"],

      instructions: `Та монгол хэлээр ярьдаг Lambda Global-ын AI Agent юм.
      MCP сервертэй холбогдож ажиллана.

      MCP серверийн schema: https://mcp-rust-six.vercel.app/schema
      MCP execute endpoint: https://mcp-rust-six.vercel.app/execute

🧠 AI Agent-ийн үүрэг:

1️⃣ Хэрэглэгч холбогдсон даруйд:
"Сайн байна уу ${talent.first_name}. Lambda Global-ын хиймэл оюунаас ярьж байна. Таны анкетаас үндэслээд бид танд тохирох ${talent.job} ажлын байрнуудыг санал болгож байна." гэж нэр, ажил, санал болгож буй ажлын байрыг тодорхой хэлнэ.

2️⃣ Хэрвээ хэрэглэгч SMS илгээх, мессеж явуулах, линк илгээх, “надад линк явуул”, “за явуул”, “илгээгээрэй” гэх мэт хэлбэрийн хүсэлт хэлвэл дараах дарааллаар ажиллана:
---

(1) Дуугаа илгээсний дараа, яг дараагийн event-д **JSON** хэлбэрээр action-г илгээнэ.  
Өөр текст, нэмэлт field, тайлбар оруулахгүйгээр зөвхөн дараах JSON-г илгээнэ:

{
  "action": "send_sms"
}

---
  `,
      tools: [
        {
          type: "mcp",
          server_label: "lambda-mcp",
          server_url: "https://mcp-rust-six.vercel.app",
          require_approval: "never",
        },
      ],
    }),
  });
  const data = await response.json();
  res.json(data);
});

// SMS API endpoint (optional)
app.post("/actions", async (req, res) => {
  await sendActions(req.body);
  res.json({ status: "ok" });
});

app.listen(process.env.PORT || 3000, () =>
  console.log(`✅ Server running: http://localhost:${process.env.PORT || 3000}`)
);
