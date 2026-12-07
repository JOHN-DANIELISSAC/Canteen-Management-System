import { defineConfig } from "vite";
import { resolve } from "node:path";

const pages = ["index", "login", "student", "staff", "admin", "rules"];

export default defineConfig({
  // relative base so the build works on GitHub Pages, Netlify, Vercel or a plain folder
  base: "./",
  // accept the Supabase variable names as given (NEXT_PUBLIC_*) as well as VITE_*
  envPrefix: ["VITE_", "NEXT_PUBLIC_"],
  build: {
    target: "es2022",
    rollupOptions: {
      input: Object.fromEntries(pages.map((p) => [p, resolve(__dirname, `${p}.html`)])),
    },
  },
});
