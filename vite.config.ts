import { resolve } from "node:path"
import { defineConfig } from "vite"

export default defineConfig({
    build: {
        rolldownOptions: {
            input: {
                panel: resolve(import.meta.dirname, "index.html"),
                content: resolve(
                    import.meta.dirname,
                    "src/content/content.ts",
                ),
            },
            output: {
                entryFileNames: (chunk) =>
                    chunk.name === "content"
                        ? "content.bundle.js"
                        : "assets/[name]-[hash].js",
            },
        },
    },
})