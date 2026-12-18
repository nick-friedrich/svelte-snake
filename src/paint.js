import { find, textOf } from './renderer.js';

const RESET = '\x1b[0m';
const colors = { green: '\x1b[42m', red: '\x1b[41m', dim: '\x1b[2m' };

/** Turn the node tree into rows of { char, style }. */
export function rasterize(root, panel = []) {
	const [screen] = find(root, 'screen');
	const { width, height } = screen.attributes;
	const inner = width * 2; // two columns per cell, so cells look square
	const columns = inner + 2 + (panel.length ? 40 : 0);

	const rows = Array.from({ length: height + 3 }, () =>
		Array.from({ length: columns }, () => ({ char: ' ', style: '' }))
	);
	const write = (x, y, text, style = '') => {
		for (const char of text) {
			if (rows[y]?.[x]) rows[y][x] = { char, style };
			x++;
		}
	};

	write(0, 0, `╭${'─'.repeat(inner)}╮`, colors.dim);
	for (let y = 1; y <= height; y++) {
		write(0, y, '│', colors.dim);
		write(inner + 1, y, '│', colors.dim);
	}
	write(0, height + 1, `╰${'─'.repeat(inner)}╯`, colors.dim);

	for (const { attributes: cell } of find(screen, 'cell')) {
		write(1 + cell.x * 2, 1 + cell.y, '  ', colors[cell.color]);
	}
	for (const status of find(screen, 'status')) write(1, height + 2, textOf(status));
	panel.slice(0, rows.length).forEach((line, y) => write(inner + 5, y, line));

	return rows;
}

/**
 * The escape codes that draw `rows`. With `previous`, only the characters that
 * changed are written. Without it, every character is.
 */
export function encode(rows, previous = null) {
	let out = '';
	let style = '';
	let cursor = null; // where the terminal's cursor is after the last write

	rows.forEach((row, y) => {
		row.forEach((now, x) => {
			const before = previous?.[y]?.[x];
			if (before && before.char === now.char && before.style === now.style) return;

			if (cursor?.x !== x || cursor?.y !== y) out += `\x1b[${y + 1};${x + 1}H`;
			if (now.style !== style) out += RESET + now.style;
			out += now.char;

			style = now.style;
			cursor = { x: x + 1, y };
		});
	});

	return style ? out + RESET : out;
}
