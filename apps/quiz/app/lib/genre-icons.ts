import {
	BookOpenTextIcon,
	ClapperboardIcon,
	FlaskConicalIcon,
	GlobeIcon,
	HouseIcon,
	LandmarkIcon,
	type LucideIcon,
	MapIcon,
	NewspaperIcon,
	PaletteIcon,
	TrophyIcon,
	UsersIcon,
} from "lucide-react";
import type { GenreId } from "./genres";

/** Worker も genres.ts を読むので、画面だけで使うアイコンは分けておく */
export const GENRE_ICONS: Record<GenreId, LucideIcon> = {
	kotoba: BookOpenTextIcon,
	"geo-history": MapIcon,
	"politics-economy": LandmarkIcon,
	society: UsersIcon,
	world: GlobeIcon,
	science: FlaskConicalIcon,
	life: HouseIcon,
	sports: TrophyIcon,
	art: PaletteIcon,
	culture: ClapperboardIcon,
	"news-2026": NewspaperIcon,
};
