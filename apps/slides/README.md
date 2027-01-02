# slides

`slides.y-kaz.com`。作者のスライドを並べるサイト。[ブランドスタジオ](../studio)の機能ではなく、共有したスライドのうち作者が選んだものを、このサイトの URL で見せる。

- 何をどの URL で見せるかは [workers/talks.ts](workers/talks.ts) だけが持つ。ブランドスタジオで共有し、その ID をここに足すと載る。公開した `slug` は外から貼られるので変えない。
- 題、紹介文、スライド、画像、PDF は、ブランドスタジオの共有から受け取る。直すとすぐに変わり、共有を止めるとここからも消える。
- 受け取る窓口は、service binding の `Sharing`（[apps/studio/workers/talks/embed.ts](../studio/workers/talks/embed.ts)）。インターネットからは呼べない。
- スライドのコードはこのサイトでは動かさず、ブランドスタジオの閉じ込めた枠（`/_deck/`）に映す。
- 共有ページと違って検索に出す。ページごとの URL は、発表の URL にまとめる。

## 手元で動かす

[apps/studio](../studio/README.md) を手元で動かしてから、もう 1 つの端末で動かす。並ぶのは、手元で共有した ID が `talks.ts` にあるものだけ。

```sh
cp apps/slides/.dev.vars.example apps/slides/.dev.vars
cd apps/slides && bun run dev:worker   # http://localhost:8794
```
