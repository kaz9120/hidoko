import { renderToReadableStream } from "react-dom/server";
import type { EntryContext } from "react-router";
import { ServerRouter } from "react-router";
import { setBuildLocale } from "~/lib/locale";

export default async function handleRequest(
	request: Request,
	responseStatusCode: number,
	responseHeaders: Headers,
	routerContext: EntryContext,
) {
	// 日本語の HTML は /ja の下に作る。
	setBuildLocale(
		new URL(request.url).pathname.startsWith("/ja/") ? "ja" : "en",
	);
	const body = await renderToReadableStream(
		<ServerRouter context={routerContext} url={request.url} />,
		{
			// 大きな画面でも、本文を分けずにその場に書く
			progressiveChunkSize: Number.POSITIVE_INFINITY,
			onError(error) {
				console.error(error);
				responseStatusCode = 500;
			},
		},
	);

	// HTML はビルドのときに作るので、書き終わるまで待つ。待たないと本文が隠れたまま届き、
	// React のスクリプトが最長 0.3 秒おいてから見せる
	await body.allReady;

	responseHeaders.set("Content-Type", "text/html");
	return new Response(body, {
		headers: responseHeaders,
		status: responseStatusCode,
	});
}
