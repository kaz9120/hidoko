import { defineCopy } from "app-kit/copy";
import { en } from "./en";
import { ja } from "./ja";

export type Copy = typeof en;

export const getCopy = defineCopy(en, ja);
