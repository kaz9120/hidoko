import { useEffect, useState } from "react";

const SHOWN_MS = 2000;

/** 押してうまくいったことを、アイコンをしばらくチェックに替えて知らせる。続けて押すと、そこから数え直す */
export function useDone() {
	const [doneAt, setDoneAt] = useState<number>();
	useEffect(() => {
		if (doneAt === undefined) return;
		const timer = setTimeout(() => setDoneAt(undefined), SHOWN_MS);
		return () => clearTimeout(timer);
	}, [doneAt]);
	return [doneAt !== undefined, () => setDoneAt(Date.now())] as const;
}
