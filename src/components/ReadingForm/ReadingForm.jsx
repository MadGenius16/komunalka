import { useState } from "react";
import { LuCalendar, LuDroplet, LuFlame, LuPlus, LuSun, LuMoon } from "react-icons/lu";
import css from "./ReadingForm.module.css";

const emptyForm = { date: "", water: "", gas: "", elDay: "", elNight: "" };

const ReadingForm = ({ onAdd, disabled }) => {
  const [form, setForm] = useState(emptyForm);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const added = await onAdd({
      date: form.date,
      water: Number(form.water),
      gas: Number(form.gas),
      elDay: Number(form.elDay),
      elNight: Number(form.elNight),
    });
    if (added) setForm(emptyForm);
  };

  return (
    <form onSubmit={handleSubmit}>
      <h2 className={css.heading}>Нові показники</h2>
      <div className={css.fields}>
        <label className={css.label}>
          <span className={css.labelText}>
            <LuCalendar className={css.iconDate} /> Дата
          </span>
          <input className={css.input} type="date" name="date" value={form.date} onChange={handleChange} required />
        </label>
        <label className={css.label}>
          <span className={css.labelText}>
            <LuDroplet className={css.iconWater} /> Вода, м³
          </span>
          <input className={css.input} type="number" min="0" step="any" name="water" value={form.water} onChange={handleChange} required />
        </label>
        <label className={css.label}>
          <span className={css.labelText}>
            <LuFlame className={css.iconGas} /> Газ, м³
          </span>
          <input className={css.input} type="number" min="0" step="any" name="gas" value={form.gas} onChange={handleChange} required />
        </label>
        <label className={css.label}>
          <span className={css.labelText}>
            <LuSun className={css.iconElectricity} /> Світло день, кВт·год
          </span>
          <input className={css.input} type="number" min="0" step="any" name="elDay" value={form.elDay} onChange={handleChange} required />
        </label>
        <label className={css.label}>
          <span className={css.labelText}>
            <LuMoon className={css.iconElectricity} /> Світло ніч, кВт·год
          </span>
          <input className={css.input} type="number" min="0" step="any" name="elNight" value={form.elNight} onChange={handleChange} required />
        </label>
      </div>
      <button className={css.button} type="submit" disabled={disabled}>
        <LuPlus size={18} /> Додати
      </button>
    </form>
  );
};

export default ReadingForm;
