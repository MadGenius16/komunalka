import { LuDownload, LuTrash2 } from "react-icons/lu";
import css from "./Actions.module.css";

const Actions = ({ canDelete, onDeleteLast, onExport }) => {
  return (
    <div className={css.actions}>
      <button className={`${css.button} ${css.delete}`} type="button" onClick={onDeleteLast} disabled={!canDelete}>
        <LuTrash2 size={18} /> Видалити останній запис
      </button>
      <button className={css.button} type="button" onClick={onExport}>
        <LuDownload size={18} /> Експорт JSON
      </button>
    </div>
  );
};

export default Actions;
