import { LuDownload, LuTrash2, LuUpload } from "react-icons/lu";
import css from "./Actions.module.css";

const Actions = ({ canDelete, onDeleteLast, onExport, onImport }) => {
  return (
    <div className={css.actions}>
      <button className={`${css.button} ${css.delete}`} type="button" onClick={onDeleteLast} disabled={!canDelete}>
        <LuTrash2 size={18} /> Видалити останній запис
      </button>
      {/* Поле вибору файлу сховане, а натискають на підпис, оформлений як кнопка */}
      <label className={css.button}>
        <LuUpload size={18} /> Імпорт JSON
        <input className={css.file} type="file" accept=".json,application/json" onChange={onImport} />
      </label>
      <button className={css.button} type="button" onClick={onExport}>
        <LuDownload size={18} /> Експорт JSON
      </button>
    </div>
  );
};

export default Actions;
