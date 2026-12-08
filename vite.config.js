import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(ROOT, "data", "records.json");

// Невеликий API у dev-сервері: GET читає data/records.json, PUT записує його.
const recordsApi = () => ({
  name: "records-api",
  configureServer(server) {
    server.middlewares.use("/api/records", async (req, res) => {
      try {
        if (req.method === "GET") {
          let text;
          try {
            text = await fs.readFile(DATA_FILE, "utf8");
          } catch (e) {
            if (e.code !== "ENOENT") throw e;
            text = '{ "records": [] }';
          }
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(text);
          return;
        }

        if (req.method === "PUT") {
          let body = "";
          for await (const chunk of req) body += chunk;
          const data = JSON.parse(body);
          if (!Array.isArray(data.records)) {
            res.statusCode = 400;
            res.end("Поле records має бути масивом");
            return;
          }
          await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
          // Запис через тимчасовий файл, щоб не залишити напівзаписаний JSON.
          const tmp = `${DATA_FILE}.tmp`;
          await fs.writeFile(tmp, `${JSON.stringify({ records: data.records }, null, 2)}\n`);
          await fs.rename(tmp, DATA_FILE);
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end('{ "ok": true }');
          return;
        }

        res.statusCode = 405;
        res.end();
      } catch (e) {
        res.statusCode = 500;
        res.end(e.message);
      }
    });
  },
});

export default defineConfig({
  plugins: [react(), recordsApi()],
  server: {
    // Зміни data/records.json не повинні перезавантажувати сторінку.
    watch: { ignored: ["**/data/**"] },
  },
});
