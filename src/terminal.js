import { parseArgs } from 'node:util';
import { mount } from 'svelte';
import Snake from './Snake.svelte';
import Unkeyed from './Snake.svelte?unkeyed';
import { encode, rasterize } from './paint.js';
import { lyingOnPath } from './path.js';
import renderer, { dispatch, onCall, writes } from './renderer.js';

const { values: flags } = parseArgs({
	options: {
		full: { type: 'boolean' }, // repaint the whole screen every frame
		log: { type: 'boolean' }, // show Svelte's calls beside the game
		unkeyed: { type: 'boolean' }, // remove the key from {#each}
		length: { type: 'string' }, // start with a longer snake, e.g. 65
		speed: { type: 'string', default: '110' }
	}
});

const { stdin, stdout } = process;

const root = renderer.createFragment();
let calls = [];
let previous = null;
let scheduled = false;

const describe = (method, [node, ...rest]) => {
	if (method === 'createElement') return `createElement <${node}>`;
	if (method === 'setAttribute') return `setAttribute  ${rest[0]}=${String(rest[1]).slice(0, 12)}`;
	if (method === 'setText') return `setText       "${rest[0]}"`;
	return method;
};

function paint() {
	scheduled = false;

	let panel = [];
	if (flags.log) {
		const visible = calls.length > 12 ? calls.slice(0, 11) : calls;
		panel = [
			`${calls.length} writes from Svelte`,
			'',
			...visible,
			...(calls.length > visible.length ? [`… ${calls.length - visible.length} more`] : [])
		];
	}

	// clip to the window, so nothing wraps
	const rows = rasterize(root, panel)
		.slice(0, stdout.rows || undefined)
		.map((row) => row.slice(0, stdout.columns || undefined));
	stdout.write(encode(rows, flags.full ? null : previous));

	previous = rows;
	calls = [];
}

// Svelte makes all its changes for an update in one go, so painting in a
// microtask draws each update once.
onCall((method, ...args) => {
	if (!writes.has(method)) return;
	if (flags.log) calls.push(describe(method, args));
	if (!scheduled) {
		scheduled = true;
		queueMicrotask(paint);
	}
});

// Mount first: without the resolve condition this throws, and the terminal is untouched.
mount(flags.unkeyed ? Unkeyed : Snake, {
	target: root,
	renderer,
	props: {
		speed: Number(flags.speed),
		...(flags.length && { start: lyingOnPath(Number(flags.length)) })
	}
});

if (!stdin.isTTY || !stdout.isTTY) {
	console.error('svelte-snake needs an interactive terminal.');
	process.exit(1);
}

stdout.write('\x1b[?1049h\x1b[?25l\x1b[2J');
process.on('exit', () => stdout.write('\x1b[0m\x1b[?25h\x1b[?1049l'));
for (const signal of ['SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit());
stdout.on('resize', () => {
	stdout.write('\x1b[2J');
	previous = null;
	paint();
});

const keys = {
	'\x1b[A': 'ArrowUp',
	'\x1b[B': 'ArrowDown',
	'\x1b[C': 'ArrowRight',
	'\x1b[D': 'ArrowLeft',
	' ': ' '
};

stdin.setRawMode(true);
stdin.setEncoding('utf8');
stdin.on('data', (data) => {
	// several key presses can arrive in one chunk
	for (const key of data.match(/\x1b\[[A-D]|[^\x1b]/g) ?? []) {
		if (key === 'q' || key === '\x03') process.exit();
		if (keys[key]) dispatch(root, 'keydown', { key: keys[key] });
	}
});
