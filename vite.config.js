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

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// У Windows файл може бути на мить зайнятий антивірусом чи індексатором — пробуємо кілька разів.
// Читання повторюємо лише коли файл зайнятий (EBUSY): помилка доступу при читанні — постійна.
// rename у Windows на зайнятому файлі ще й дає EPERM/EACCES, тож для нього список ширший.
const READ_BUSY = ["EBUSY"];
const RENAME_BUSY = ["EBUSY", "EPERM", "EACCES"];
const withRetry = async (action, busyCodes) => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await action();
    } catch (e) {
      if (!busyCodes.includes(e.code) || attempt === 5) throw e;
      await wait(50 * attempt);
    }
  }
};

const readData = async () => {
  let text;
  try {
    text = await withRetry(() => fs.readFile(DATA_FILE, "utf8"), READ_BUSY);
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

// Пишемо в окремий тимчасовий файл і перейменовуємо: файл ніколи не буває напівзаписаним.
const writeData = async (data) => {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DATA_FILE}.${process.pid}.${Date.now()}.tmp`; // унікальна назва для кожного запису
  try {
    await fs.writeFile(tmp, `${JSON.stringify(data, null, 2)}\n`);
    await withRetry(() => fs.rename(tmp, DATA_FILE), RENAME_BUSY);
  } catch (e) {
    // Не залишаємо сміття, хоч би де стався збій. Якщо й прибрати не вдалося —
    // не страшно: головне повернути початкову помилку, а не помилку прибирання.
    await fs.rm(tmp, { force: true }).catch(() => {});
    throw e;
  }
};

// Читання й записи виконуються по черзі, а не одночасно:
// читання ніколи не потрапить на момент, коли файл підміняється.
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

// Записи займають кілобайти; більше 5 МБ — явно помилка або атака
const MAX_BODY_SIZE = 5 * 1024 * 1024;

// Повертає { data } з розібраним JSON (null, якщо це не JSON) або { tooLarge: true }
const readBody = async (req) => {
  let body = "";
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_SIZE) return { tooLarge: true };
    body += chunk;
  }
  try {
    return { data: JSON.parse(body) };
  } catch {
    return { data: null };
  }
};

// Чи лежить файл у теці komunalka/data (у Windows регістр літер у шляху не важливий)
const normalize = (p) => (process.platform === "win32" ? p.toLowerCase() : p);
const isInDataDir = (file) => {
  const full = normalize(path.resolve(file));
  const dir = normalize(DATA_DIR);
  return full === dir || full.startsWith(dir + path.sep);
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
          sendJson(res, 200, await inQueue(readData));
          return;
        }

        if (req.method === "PUT") {
          const { data: body, tooLarge } = await readBody(req);
          if (tooLarge) {
            // Відповідаємо й закриваємо з'єднання, решту тіла не читаємо
            res.setHeader("Connection", "close");
            res.on("finish", () => req.destroy());
            sendJson(res, 413, { error: "Завеликий запит" });
            return;
          }
          if (!body || typeof body !== "object" || !Array.isArray(body.records)) {
            sendJson(res, 400, { error: "Очікується JSON з масивом records" });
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
      ignored: [isInDataDir],
    },
  },
});
