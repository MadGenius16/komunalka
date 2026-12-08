import { useEffect, useState } from "react";
import axios from "axios";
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

function App() {
  const [records, setRecords] = useState([]);
  // Номер версії файлу: сервер не дасть зберегти, якщо файл уже змінили в іншій вкладці
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");
  // Поки записи читаються або зберігаються, кнопки вимкнені
  const [isLoading, setIsLoading] = useState(true);
  // Якщо файл не прочитався, нічого не зберігаємо — інакше перезапишемо дані, яких не бачили
  const [loadFailed, setLoadFailed] = useState(false);

  // Читаємо записи з data/records.json при старті
  useEffect(() => {
    const fetchRecords = async () => {
      try {
        const response = await axios.get("/api/records");
        const list = response.data.records;
        if (!Array.isArray(list) || !list.every(isValidRecord)) {
          throw new Error("bad data");
        }
        setRecords(list);
        setVersion(response.data.version);
      } catch {
        setLoadFailed(true);
        setError(
          "Не вдалося прочитати записи з data/records.json. Перевірте, що застосунок запущено командою npm run dev і файл не пошкоджено. Збереження вимкнено, щоб не втратити дані"
        );
      } finally {
        setIsLoading(false);
      }
    };
    fetchRecords();
  }, []);

  // Записуємо у файл; на сторінці показуємо тільки те, що збереглося
  const saveRecords = async (newRecords) => {
    setIsLoading(true);
    try {
      const response = await axios.put("/api/records", { records: newRecords, version });
      setRecords(newRecords);
      setVersion(response.data.version);
      return true;
    } catch (err) {
      if (err.response && err.response.status === 409) {
        setError("Записи вже змінено в іншій вкладці. Оновіть сторінку, щоб побачити актуальні дані");
      } else {
        setError("Не вдалося зберегти у файл. Зміни не застосовано");
      }
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const allRecords = [...initial, ...records];

  const addRecord = async (reading) => {
    const prev = allRecords[allRecords.length - 1];
    // Найперший показник (коли немає жодного попереднього) — точка відліку без суми
    if (!prev) {
      setError("");
      return await saveRecords([reading]);
    }
    const problem = checkReading(reading, prev);
    if (problem) {
      setError(problem);
      return false;
    }
    setError("");
    const cost = calcCost(reading, prev, tariffs);
    return await saveRecords([...records, { ...reading, tariffs, cost }]);
  };

  const deleteLast = () => {
    const last = records[records.length - 1];
    if (!window.confirm(`Видалити запис за ${formatDate(last.date)}?`)) return;
    setError("");
    saveRecords(records.slice(0, -1));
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

  const grandTotal = allRecords.reduce((sum, record) => sum + recordTotal(record), 0);
  const canSave = !isLoading && !loadFailed;

  return (
    <div className={css.container}>
      <header className={css.card}>
        <h1 className={css.title}>Комуналка</h1>
        <p className={css.subtitle}>Облік води, газу та електроенергії</p>
        <TariffInfo tariffs={tariffs} />
      </header>

      <section className={css.card}>
        <ReadingForm onAdd={addRecord} disabled={!canSave} />
        {error && <Notification message={error} />}
      </section>

      <section className={css.card}>
        <ReadingsTable records={allRecords} grandTotal={grandTotal} />
        <Actions
          canDelete={canSave && records.length > 0}
          onDeleteLast={deleteLast}
          onExport={exportData}
        />
      </section>
    </div>
  );
}

export default App;
