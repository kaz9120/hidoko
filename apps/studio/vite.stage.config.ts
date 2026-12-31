import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// スライドを動かす部品（stage/）。作品のコードはこれを読み込んだあとに動くので、
// 名前を固定した 1 つのファイルにする。版は読み込む側が ?v= で付ける
export default defineConfig({
	plugins: [react()],
	publicDir: false,
	define: { "process.env.NODE_ENV": JSON.stringify("production") },
	build: {
		outDir: "build/client/_stage",
		emptyOutDir: true,
		cssCodeSplit: false,
		lib: {
			entry: "stage/player.tsx",
			formats: ["iife"],
			name: "stage",
			fileName: () => "player.js",
			cssFileName: "player",
		},
	},
});
