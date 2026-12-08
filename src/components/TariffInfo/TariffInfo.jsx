import { LuDroplet, LuFlame, LuZap } from "react-icons/lu";
import css from "./TariffInfo.module.css";
import { formatMoney } from "../../utils/calc";

const TariffInfo = ({ tariffs }) => {
  const { electricity, gas, water } = tariffs;
  return (
    <ul className={css.list}>
      <li className={`${css.chip} ${css.water}`}>
        <LuDroplet size={18} />
        Вода {formatMoney(water.perM3)} грн/м³ + {formatMoney(water.monthlyFee)} грн/міс
      </li>
      <li className={`${css.chip} ${css.gas}`}>
        <LuFlame size={18} />
        Газ {formatMoney(gas)} грн/м³
      </li>
      <li className={`${css.chip} ${css.electricity}`}>
        <LuZap size={18} />
        Світло {formatMoney(electricity.day)} / {formatMoney(electricity.night)} грн/кВт·год
      </li>
    </ul>
  );
};

export default TariffInfo;
