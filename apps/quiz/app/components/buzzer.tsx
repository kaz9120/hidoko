/** 早押しのボタン。親指で押しやすいように大きくし、押すと沈む */
export function Buzzer({
	label,
	onPress,
}: {
	label: string;
	onPress: () => void;
}) {
	return (
		<button
			className="group relative size-36 touch-manipulation rounded-full focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-4 [@media(max-height:700px)]:size-28"
			onClick={onPress}
			type="button"
		>
			<span
				aria-hidden="true"
				className="absolute inset-0 translate-y-2.5 rounded-full bg-brand-active"
			/>
			<span className="absolute inset-0 flex items-center justify-center rounded-full bg-brand font-semibold text-fg-on-brand text-xl transition-transform duration-75 group-hover:bg-brand-hover group-active:translate-y-2">
				{label}
			</span>
		</button>
	);
}
