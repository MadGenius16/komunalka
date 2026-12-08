// Округлення до копійок
const round = (n) => Math.round(n * 100) / 100;

// Різниця показників без «хвостів» дробових чисел: 301.2 - 296.5 = 4.7, а не 4.6999999
export const diff = (a, b) => Math.round((a - b) * 1000) / 1000;

// 1242.5 -> "1 242,50"
export const formatMoney = (n) =>
  n.toLocaleString("uk-UA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// "2026-11-30" -> "30.11.2026"
export const formatDate = (date) => date.split("-").reverse().join(".");

// Скільки коштує запис порівняно з попереднім.
// Доставка води береться раз на місяць: тільки якщо попередній запис був в іншому місяці.
export const calcCost = (reading, prev, tariffs) => {
  const sameMonth = reading.date.slice(0, 7) === prev.date.slice(0, 7);
  const fee = sameMonth ? 0 : tariffs.water.monthlyFee;

  const water = round(diff(reading.water, prev.water) * tariffs.water.perM3 + fee);
  const gas = round(diff(reading.gas, prev.gas) * tariffs.gas);
  const el = round(
    diff(reading.elDay, prev.elDay) * tariffs.electricity.day +
      diff(reading.elNight, prev.elNight) * tariffs.electricity.night
  );

  return { water, gas, el, fee, total: round(water + gas + el) };
};

const names = { water: "вода", gas: "газ", elDay: "світло день", elNight: "світло ніч" };

// Повертає текст помилки або "" якщо все добре.
export const checkReading = (reading, prev) => {
  if (reading.date <= prev.date) {
    return `Дата має бути пізнішою за ${formatDate(prev.date)}`;
  }
  for (const key of Object.keys(names)) {
    if (reading[key] < prev[key]) {
      return `Показник «${names[key]}» (${reading[key]}) менший за попередній (${prev[key]})`;
    }
  }
  return "";
};
