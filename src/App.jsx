import { useEffect, useState } from "react";
import axios from "axios";
import { LuRefreshCw } from "react-icons/lu";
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

// Номер останнього запущеного читання файлу (див. loadRecords)
let lastLoadId = 0;

function App() {
  const [records, setRecords] = useState([]);
  // Номер версії файлу: сервер не дасть зберегти, якщо файл уже змінили в іншій вкладці
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");
  // Поки записи читаються або зберігаються, кнопки вимкнені
  const [isLoading, setIsLoading] = useState(true);
  // Якщо файл не прочитався, нічого не зберігаємо — інакше перезапишемо дані, яких не бачили
  const [loadFailed, setLoadFailed] = useState(false);

  // Читаємо записи з data/records.json. Повертає прочитані записи або null, якщо не вдалося.
  const loadRecords = async () => {
    // Якщо читань запущено кілька, враховуємо лише відповідь на останнє
    lastLoadId += 1;
    const loadId = lastLoadId;
    setIsLoading(true);
    try {
      const response = await axios.get("/api/records");
      if (loadId !== lastLoadId) return null; // запущено новіше читання — ця відповідь застаріла
      const list = response.data.records;
      if (!Array.isArray(list) || !list.every(isValidRecord)) {
        throw new Error("bad data");
      }
      setRecords(list);
      setVersion(response.data.version);
      setLoadFailed(false);
      setError("");
      setIsLoading(false);
      return list;
    } catch (err) {
      if (loadId !== lastLoadId) return null;
      setLoadFailed(true);
      if (err.response && err.response.status === 403) {
        const port = window.location.port ? `:${window.location.port}` : "";
        setError(`Записи доступні лише на цьому комп'ютері: відкрийте застосунок за адресою http://localhost${port}`);
      } else {
        setError(
          "Не вдалося прочитати записи з data/records.json. Перевірте, що застосунок запущено командою npm run dev і файл не пошкоджено. Збереження вимкнено, щоб не втратити дані"
        );
      }
      setIsLoading(false);
      return null;
    }
  };

  // Читаємо записи при старті
  useEffect(() => {
    loadRecords();
  }, []);

  // Записуємо у файл; на сторінці показуємо тільки те, що збереглося
  const saveRecords = async (newRecords) => {
    setIsLoading(true);
    try {
      const response = await axios.put("/api/records", { records: newRecords, version });
      setRecords(newRecords);
      setVersion(response.data.version);
      setIsLoading(false);
      return true;
    } catch (err) {
      const conflict = err.response && err.response.status === 409;
      // Запис міг і дійти до файлу, а відповідь загубитися — тож читаємо файл заново,
      // щоб сторінка й версія знову збігалися з тим, що насправді збережено
      const fileRecords = await loadRecords();

      // У файлі вже саме те, що ми зберігали — отже, збереження вдалося
      if (fileRecords && JSON.stringify(fileRecords) === JSON.stringify(newRecords)) {
        return true;
      }

      const saveError = conflict
        ? "Не вдалося зберегти: записи вже змінено в іншій вкладці."
        : "Не вдалося зберегти показники у файл.";
      if (fileRecords) {
        setError(`${saveError} Показано актуальні дані — спробуйте ще раз`);
      } else {
        setError(
          `${saveError} Перечитати файл теж не вдалося — перевірте, що застосунок запущено командою npm run dev, і натисніть «Спробувати ще раз»`
        );
      }
      return false;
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
        {loadFailed && !isLoading && (
          <button className={css.retry} type="button" onClick={loadRecords}>
            <LuRefreshCw size={18} /> Спробувати ще раз
          </button>
        )}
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
