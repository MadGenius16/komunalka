import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Відносні шляхи: зібрана сторінка працює за будь-якою адресою,
  // зокрема на GitHub Pages (https://<користувач>.github.io/<репозиторій>/)
  base: "./",
});
