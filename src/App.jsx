import { useEffect, useState } from "react";
import axios from "axios";
import css from "./App.module.css";
import data from "./data/tariffs.json";
import { calcCost, checkReading, formatDate } from "./utils/calc";
import TariffInfo from "./components/TariffInfo/TariffInfo";
import ReadingForm from "./components/ReadingForm/ReadingForm";
import Notification from "./components/Notification/Notification";
import ReadingsTable from "./components/ReadingsTable/ReadingsTable";
import Actions from "./components/Actions/Actions";

const tariffs = data.tariffs;

function App() {
  const [records, setRecords] = useState([]);
  const [error, setError] = useState("");
  // Поки записи читаються або зберігаються, кнопки вимкнені
  const [isLoading, setIsLoading] = useState(true);

  // Читаємо записи з data/records.json при старті
  useEffect(() => {
    const fetchRecords = async () => {
      try {
        const response = await axios.get("/api/records");
        setRecords(response.data.records || []);
      } catch {
        setError("Не вдалося прочитати записи. Запустіть застосунок командою npm run dev");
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
      await axios.put("/api/records", { records: newRecords });
      setRecords(newRecords);
      return true;
    } catch {
      setError("Не вдалося зберегти у файл. Зміни не застосовано");
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const allRecords = [...data.initial, ...records];

  const addRecord = async (reading) => {
    const prev = allRecords[allRecords.length - 1];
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

  // Початкові записи мають готову суму (total), нові — пораховану (cost.total)
  const grandTotal = allRecords.reduce(
    (sum, record) => sum + (record.cost ? record.cost.total : record.total),
    0
  );

  return (
    <div className={css.container}>
      <header className={css.card}>
        <h1 className={css.title}>Комуналка</h1>
        <p className={css.subtitle}>Облік води, газу та електроенергії</p>
        <TariffInfo tariffs={tariffs} />
      </header>

      <section className={css.card}>
        <ReadingForm onAdd={addRecord} disabled={isLoading} />
        {error && <Notification message={error} />}
      </section>

      <section className={css.card}>
        <ReadingsTable records={allRecords} grandTotal={grandTotal} />
        <Actions
          canDelete={!isLoading && records.length > 0}
          onDeleteLast={deleteLast}
          onExport={exportData}
        />
      </section>
    </div>
  );
}

export default App;
