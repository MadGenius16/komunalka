import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(ROOT, "data");
const DATA_FILE = path.join(DATA_DIR, "records.json");

// ---------- Робота з файлом data/records.json ----------
// Формат файлу: { "version": 3, "records": [...] }.
// version зростає з кожним записом: так сервер помічає, що вкладка працює зі старими даними.

const readData = async () => {
  let text;
  try {
    text = await fs.readFile(DATA_FILE, "utf8");
  } catch (e) {
    if (e.code === "ENOENT") return { version: 0, records: [] }; // файлу ще немає
    throw e;
  }
  const data = JSON.parse(text); // зламаний JSON -> помилка, і файл ніхто не перезапише
  if (!data || !Array.isArray(data.records)) {
    throw new Error("у файлі немає масиву records");
  }
  return { version: Number.isInteger(data.version) ? data.version : 0, records: data.records };
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Пишемо в окремий тимчасовий файл і перейменовуємо: файл ніколи не буває напівзаписаним.
const writeData = async (data) => {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DATA_FILE}.${process.pid}.${Date.now()}.tmp`; // унікальна назва для кожного запису
  await fs.writeFile(tmp, `${JSON.stringify(data, null, 2)}\n`);
  // У Windows файл може бути на мить зайнятий антивірусом чи індексатором — пробуємо кілька разів.
  for (let attempt = 1; ; attempt += 1) {
    try {
      await fs.rename(tmp, DATA_FILE);
      return;
    } catch (e) {
      const busy = ["EPERM", "EBUSY", "EACCES"].includes(e.code);
      if (!busy || attempt === 5) {
        await fs.rm(tmp, { force: true });
        throw e;
      }
      await wait(50 * attempt);
    }
  }
};

// Записи виконуються по черзі, а не одночасно.
let queue = Promise.resolve();
const inQueue = (task) => {
  const result = queue.then(task);
  queue = result.catch(() => {});
  return result;
};

// ---------- Захист від сторонніх сайтів ----------
const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

const isLocal = (value) => {
  if (!value) return true;
  try {
    const url = new URL(value.includes("://") ? value : `http://${value}`);
    return LOCAL_HOSTS.includes(url.hostname);
  } catch {
    return false;
  }
};

const sendJson = (res, status, body) => {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
};

const readBody = async (req) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  return JSON.parse(body);
};

// ---------- API у dev-сервері: GET читає, PUT записує ----------
const recordsApi = () => ({
  name: "records-api",
  configureServer(server) {
    server.middlewares.use("/api/records", async (req, res) => {
      // Відповідаємо лише сторінкам з цього комп'ютера (захист від DNS rebinding)
      if (!isLocal(req.headers.host) || !isLocal(req.headers.origin)) {
        sendJson(res, 403, { error: "Доступ лише з localhost" });
        return;
      }

      try {
        if (req.method === "GET") {
          sendJson(res, 200, await readData());
          return;
        }

        if (req.method === "PUT") {
          const body = await readBody(req);
          if (!Array.isArray(body.records)) {
            sendJson(res, 400, { error: "Поле records має бути масивом" });
            return;
          }
          const result = await inQueue(async () => {
            const current = await readData();
            if (body.version !== current.version) {
              return { status: 409, body: { error: "Записи вже змінено в іншій вкладці" } };
            }
            const next = { version: current.version + 1, records: body.records };
            await writeData(next);
            return { status: 200, body: { version: next.version } };
          });
          sendJson(res, result.status, result.body);
          return;
        }

        sendJson(res, 405, { error: "Метод не підтримується" });
      } catch (e) {
        sendJson(res, 500, { error: e.message });
      }
    });
  },
});

export default defineConfig({
  plugins: [react(), recordsApi()],
  server: {
    watch: {
      // Ігноруємо лише komunalka/data (файл із записами), а src/data/tariffs.json і далі відстежуємо
      ignored: [(file) => path.resolve(file).startsWith(DATA_DIR)],
    },
  },
});
