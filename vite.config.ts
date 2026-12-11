import { defineConfig } from "vite";
import { interfaceMessages } from "./scripts/interface-messages";

export default defineConfig({
  plugins: [interfaceMessages()],
  clearScreen: false,
  server: { host: "127.0.0.1", port: 1420, strictPort: true },
});
