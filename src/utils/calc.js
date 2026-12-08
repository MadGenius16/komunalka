// Округлення до копійок
const round = (n) => Math.round(n * 100) / 100;

// Різниця показників без «хвостів» дробових чисел: 301.2 - 296.5 = 4.7, а не 4.6999999
export const diff = (a, b) => Math.round((a - b) * 1000) / 1000;

// 1242.5 -> "1 242,50"
export const formatMoney = (n) =>
  n.toLocaleString("uk-UA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// "2026-11-30" -> "30.11.2026"
export const formatDate = (date) => date.split("-").reverse().join(".");

const fields = ["water", "gas", "elDay", "elNight"];

const allNumbers = (object, keys) => keys.every((key) => typeof object[key] === "number");

// Чи схожий запис на справжній: дата, чотири показники і (якщо є) усі суми та спожите
export const isValidRecord = (record) => {
  if (!record || typeof record.date !== "string" || !allNumbers(record, fields)) return false;
  const cost = record.cost;
  if (!cost) return true; // точка відліку або початкові дані — без суми
  if (!allNumbers(cost, ["water", "gas", "el", "total"])) return false;
  return !cost.used || allNumbers(cost.used, fields);
};

// Сума рядка: у нових записів — порахована (cost.total), у початкових — готова (total)
export const recordTotal = (record) => {
  if (record.cost) return record.cost.total;
  return typeof record.total === "number" ? record.total : 0;
};

// Скільки коштує запис порівняно з попереднім.
// Доставка води береться раз на місяць: тільки якщо попередній запис був в іншому місяці.
// used — спожите; зберігається разом із сумою, щоб таблиця завжди показувала те, за що порахували.
export const calcCost = (reading, prev, tariffs) => {
  const used = {
    water: diff(reading.water, prev.water),
    gas: diff(reading.gas, prev.gas),
    elDay: diff(reading.elDay, prev.elDay),
    elNight: diff(reading.elNight, prev.elNight),
  };

  const sameMonth = reading.date.slice(0, 7) === prev.date.slice(0, 7);
  const fee = sameMonth ? 0 : tariffs.water.monthlyFee;

  const water = round(used.water * tariffs.water.perM3 + fee);
  const gas = round(used.gas * tariffs.gas);
  const el = round(used.elDay * tariffs.electricity.day + used.elNight * tariffs.electricity.night);

  return { used, water, gas, el, fee, total: round(water + gas + el) };
};

const names = { water: "вода", gas: "газ", elDay: "світло день", elNight: "світло ніч" };

// Повертає текст помилки або "" якщо все добре.
export const checkReading = (reading, prev) => {
  if (reading.date <= prev.date) {
    return `Дата має бути пізнішою за ${formatDate(prev.date)}`;
  }
  for (const key of fields) {
    if (reading[key] < prev[key]) {
      return `Показник «${names[key]}» (${reading[key]}) менший за попередній (${prev[key]})`;
    }
  }
  return "";
};
