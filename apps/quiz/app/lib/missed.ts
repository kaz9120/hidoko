import { dueAt, type Progress } from "./progress";
import { QUESTION_INDEX } from "./question-index";

/** 間違えた問題を、復習する日の早い順に並べる */
export const missedQuestions = (records: Progress["records"]) =>
	QUESTION_INDEX.flatMap(({ id }) => {
		const due = dueAt(records[id]);
		return due === undefined ? [] : [{ id, due }];
	}).sort((a, b) => a.due - b.due);
