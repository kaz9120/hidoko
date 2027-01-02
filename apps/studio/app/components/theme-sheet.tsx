/** テーマの見本の 4 枚。どのテーマも同じ中身なので、並べると見比べられる */
export const ThemeSheet = ({ url, title }: { url: string; title: string }) => (
	<div className="aspect-video overflow-hidden bg-surface-sunken">
		<iframe
			aria-hidden
			className="pointer-events-none size-full"
			loading="lazy"
			// 中は書いた人のコード。返すときにも同じように閉じ込めている
			sandbox="allow-scripts"
			src={url}
			tabIndex={-1}
			title={title}
		/>
	</div>
);
