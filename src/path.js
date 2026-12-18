export const WIDTH = 30;
export const HEIGHT = 14;

/** A path through every cell: right along one row, left along the next. */
export const path = Array.from({ length: WIDTH * HEIGHT }, (_, i) => {
	const y = Math.floor(i / WIDTH);
	const x = i % WIDTH;
	return { x: y % 2 ? WIDTH - 1 - x : x, y };
});

/** A snake of `length` lying on the path, head first. */
export const lyingOnPath = (length) => path.slice(0, length).reverse();
