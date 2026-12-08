import { useEffect, useState } from "react";
import css from "./App.module.css";
import data from "./data/tariffs.json";
import { calcCost, checkReading, formatDate, isValidRecord, recordTotal } from "./utils/calc";
import TariffInfo from "./components/TariffInfo/TariffInfo";
import ReadingForm from "./components/ReadingForm/ReadingForm";
import Notification from "./components/Notification/Notification";
import ReadingsTable from "./components/ReadingsTable/ReadingsTable";
import Actions from "./components/Actions/Actions";

const tariffs = data.tariffs;
const initial = data.initial || [];
const lastInitial = initial[initial.length - 1];

// Під цим ключем записи лежать у пам'яті браузера (localStorage)
const STORAGE_KEY = "komunalka-records";

// Перевіряємо список записів: масив, кожен запис правильний
const isValidList = (list) => Array.isArray(list) && list.every(isValidRecord);

// Читаємо збережені записи. Повертає масив або null, якщо збережене пошкоджене.
const readSaved = () => {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === null) return [];
  try {
    const list = JSON.parse(saved);
    return isValidList(list) ? list : null;
  } catch {
    return null;
  }
};

// Читаємо один раз, коли сторінка відкривається
const saved = readSaved();

function App() {
  const [records, setRecords] = useState(saved || []);
  // Якщо збережені дані пошкоджені, нічого не записуємо — інакше зітремо їх
  const [loadFailed, setLoadFailed] = useState(saved === null);
  const [error, setError] = useState(
    saved === null
      ? "Не вдалося прочитати збережені записи. Збереження вимкнено, щоб не втратити дані — відновіть їх через «Імпорт JSON» з резервної копії"
      : ""
  );

  // Після кожної зміни записуємо в пам'ять браузера
  useEffect(() => {
    if (loadFailed) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch {
      setError("Не вдалося зберегти записи в пам'ять браузера. Зробіть «Експорт JSON», щоб не втратити дані");
    }
  }, [records, loadFailed]);

  const allRecords = [...initial, ...records];

  const addRecord = (reading) => {
    const prev = allRecords[allRecords.length - 1];
    // Найперший показник (коли немає жодного попереднього) — точка відліку без суми
    if (!prev) {
      setError("");
      setRecords([reading]);
      return true;
    }
    const problem = checkReading(reading, prev);
    if (problem) {
      setError(problem);
      return false;
    }
    setError("");
    const cost = calcCost(reading, prev, tariffs);
    setRecords([...records, { ...reading, tariffs, cost }]);
    return true;
  };

  const deleteLast = () => {
    const last = records[records.length - 1];
    if (!window.confirm(`Видалити запис за ${formatDate(last.date)}?`)) return;
    setError("");
    setRecords(records.slice(0, -1));
  };

  const exportData = () => {
    const json = JSON.stringify({ tariffs, records: allRecords }, null, 2);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    link.download = "komunalka.json";
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      URL.revokeObjectURL(link.href);
      link.remove();
    }, 1000);
  };

  // Завантажуємо записи з файлу, зробленого «Експорт JSON» (на цьому чи іншому пристрої)
  const importData = async (event) => {
    const file = event.target.files[0];
    event.target.value = ""; // щоб той самий файл можна було вибрати ще раз
    if (!file) return;

    let list;
    try {
      list = JSON.parse(await file.text()).records;
    } catch {
      list = null;
    }
    if (!isValidList(list)) {
      setError("Цей файл не схожий на експорт «Комуналки»");
      return;
    }

    // Початкові дані вже є в tariffs.json — беремо лише записи після них
    const newRecords = lastInitial ? list.filter((record) => record.date > lastInitial.date) : list;
    if (!window.confirm(`Замінити поточні записи (${records.length}) записами з файлу (${newRecords.length})?`)) {
      return;
    }
    setError("");
    setRecords(newRecords);
    setLoadFailed(false);
  };

  const grandTotal = allRecords.reduce((sum, record) => sum + recordTotal(record), 0);

  return (
    <div className={css.container}>
      <header className={css.card}>
        <h1 className={css.title}>Комуналка</h1>
        <p className={css.subtitle}>Облік води, газу та електроенергії</p>
        <TariffInfo tariffs={tariffs} />
      </header>

      <section className={css.card}>
        <ReadingForm onAdd={addRecord} disabled={loadFailed} />
        {error && <Notification message={error} />}
      </section>

      <section className={css.card}>
        <ReadingsTable records={allRecords} grandTotal={grandTotal} />
        <Actions
          canDelete={!loadFailed && records.length > 0}
          onDeleteLast={deleteLast}
          onExport={exportData}
          onImport={importData}
        />
        <p className={css.note}>
          Записи зберігаються лише в цьому браузері. Час від часу робіть «Експорт JSON» — це ваша резервна копія і
          спосіб перенести дані на інший пристрій.
        </p>
      </section>
    </div>
  );
}

export default App;
