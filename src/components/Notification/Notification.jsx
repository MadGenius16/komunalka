import { LuCircleAlert } from "react-icons/lu";
import css from "./Notification.module.css";

const Notification = ({ message }) => {
  return (
    <p className={css.message} role="alert">
      <LuCircleAlert size={18} className={css.icon} />
      {message}
    </p>
  );
};

export default Notification;
