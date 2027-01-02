import { useEffect, useRef } from "react";
import { useCopy } from "~/lib/locale";
import type { Notes } from "~/lib/notes";

interface NoteFieldProps {
	notes: Notes;
	/** scene/step */
	state: string;
	/** 保存してある文 */
	note: string;
}

/** 1 つの状態の「話すこと」。その場で書き換え、欄を離れると保存する */
export function NoteField({ notes, state, note }: NoteFieldProps) {
	const { player } = useCopy();
	const save = () => notes.save(state);

	// ほかの窓でスライドを送ると、欄を離れないまま次の状態に替わる
	const latest = useRef(save);
	latest.current = save;
	useEffect(() => () => latest.current(), []);

	return (
		<textarea
			aria-label={`${player.notes} ${state}`}
			className="field-sizing-content -mx-2 w-full resize-none rounded-md bg-transparent px-2 py-1 text-base text-fg leading-[1.9] outline-none placeholder:text-fg-subtle hover:bg-surface-overlay focus-visible:outline-2 focus-visible:outline-focus"
			onBlur={save}
			onChange={(e) => notes.change(state, e.target.value, note)}
			onKeyDown={(e) => {
				if ((e.metaKey || e.ctrlKey) && e.key === "s") {
					e.preventDefault();
					save();
				}
			}}
			placeholder={player.notes}
			rows={1}
			value={notes.textOf(state, note)}
		/>
	);
}
