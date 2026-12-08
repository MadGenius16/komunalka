import { LuDroplet, LuFlame, LuZap } from "react-icons/lu";
import css from "./ReadingsTable.module.css";
import { diff, formatDate, formatMoney } from "../../utils/calc";

const ReadingsTable = ({ records, grandTotal }) => {
  return (
    <div className={css.wrapper}>
      <table className={css.table}>
        <thead>
          <tr>
            <th className={css.th}>Дата</th>
            <th className={css.th}>
              <span className={css.thContent}>
                <LuDroplet className={css.iconWater} /> Вода
              </span>
            </th>
            <th className={css.th}>
              <span className={css.thContent}>
                <LuFlame className={css.iconGas} /> Газ
              </span>
            </th>
            <th className={css.th}>
              <span className={css.thContent}>
                <LuZap className={css.iconElectricity} /> Світло (день / ніч / разом)
              </span>
            </th>
            <th className={css.th}>Сума, грн</th>
          </tr>
        </thead>
        <tbody>
          {records.map((record, index) => {
            const prev = records[index - 1];
            const cost = record.cost;
            return (
              <tr key={record.date} className={css.row}>
                <td className={css.td}>{formatDate(record.date)}</td>
                <td className={css.td}>
                  {record.water}
                  {cost && (
                    <span className={css.sub}>
                      +{diff(record.water, prev.water)} м³ · {formatMoney(cost.water)} грн
                      {cost.fee === 0 && " · без доставки"}
                    </span>
                  )}
                </td>
                <td className={css.td}>
                  {record.gas}
                  {cost && (
                    <span className={css.sub}>
                      +{diff(record.gas, prev.gas)} м³ · {formatMoney(cost.gas)} грн
                    </span>
                  )}
                </td>
                <td className={css.td}>
                  {record.elDay} / {record.elNight} / {Math.round((record.elDay + record.elNight) * 1000) / 1000}
                  {cost && (
                    <span className={css.sub}>
                      +{diff(record.elDay, prev.elDay)} / +{diff(record.elNight, prev.elNight)} кВт·год ·{" "}
                      {formatMoney(cost.el)} грн
                    </span>
                  )}
                </td>
                <td className={`${css.td} ${css.total}`}>
                  {formatMoney(cost ? cost.total : record.total)}
                  {!cost && <span className={css.sub}>початкові дані</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <td className={css.foot} colSpan={4}>
              Разом за всі періоди
            </td>
            <td className={`${css.foot} ${css.grandTotal}`}>{formatMoney(grandTotal)} грн</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
};

export default ReadingsTable;
