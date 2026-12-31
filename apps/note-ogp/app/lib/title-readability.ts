import { FRAME_WIDTH } from "~/lib/og-templates";

/**
 * タイトルが note のタイムラインで読める大きさかを判定する。
 *
 * 台紙は 1280px 幅で組むが、読み手が最初に見るのはタイムラインのカード
 * （モバイルで 343px）。ここで潰れると、どれだけ台紙が整っていても伝わらない。
 * 閾値を台紙から離してここに置き、タイトル入力の隣で警告に使う。
 */

const TIMELINE_CARD_WIDTH = 343;
const TIMELINE_SCALE = TIMELINE_CARD_WIDTH / FRAME_WIDTH;
/** タイムライン実寸でこれを下回ると読めない */
const MIN_READABLE_PX = 10;
const WARN_BELOW_PX = Math.ceil(MIN_READABLE_PX / TIMELINE_SCALE);

/**
 * @param titleFontSize 台紙が確定したフォントサイズ（1280px 基準）。
 *   未計測なら null
 */
export const isTitleTooSmall = (titleFontSize: number | null): boolean =>
	titleFontSize !== null && titleFontSize < WARN_BELOW_PX;
