import { defineConfig } from "vite";

// 共有したページの、枠の外の操作（stage/frame.ts）。部品（vite.stage.config.ts）と同じ所に置く
export default defineConfig({
	publicDir: false,
	build: {
		outDir: "build/client/_stage",
		emptyOutDir: false,
		lib: {
			entry: "stage/frame.ts",
			formats: ["iife"],
			name: "frame",
			fileName: () => "frame.js",
		},
	},
});
