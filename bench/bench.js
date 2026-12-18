import { writeFileSync } from 'node:fs';
import Snake from '../src/Snake.svelte';
import Unkeyed from '../src/Snake.svelte?unkeyed';
import { encode, rasterize } from '../src/paint.js';
import { onCall, writes } from '../src/renderer.js';
import { drive } from './drive.js';
import { version } from 'svelte/package.json';

const LENGTHS = [5, 65, 185, 365]; // all start on a row that runs to the right
const MOVES = 30; // one full row, including the turn
const ROUNDS = 200; // for timing

const median = (list) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const round = (n, digits = 1) => Number(n.toFixed(digits));

function count(Component, length) {
	const game = drive(Component, length);
	const frames = [];
	let previous = rasterize(game.root);

	for (let i = 0; i < MOVES; i++) {
		const calls = {};
		game.steer();
		onCall((method) => (calls[method] = (calls[method] ?? 0) + 1));
		game.move();
		onCall(() => {});

		const rows = rasterize(game.root);
		const total = (wanted) =>
			Object.entries(calls).reduce((sum, [name, n]) => sum + (writes.has(name) === wanted ? n : 0), 0);
		frames.push({
			calls,
			writes: total(true),
			reads: total(false),
			full: Buffer.byteLength(encode(rows)),
			diff: Buffer.byteLength(encode(rows, previous))
		});
		previous = rows;
	}
	game.destroy();

	const range = (key) => {
		const list = frames.map((f) => f[key]);
		return { mean: round(mean(list)), min: Math.min(...list), max: Math.max(...list) };
	};
	return {
		writes: range('writes'),
		reads: range('reads'),
		fullBytes: range('full'),
		diffBytes: range('diff'),
		typicalMove: frames[5].calls
	};
}

/** Median time of one move in microseconds: game logic, Svelte and the node tree, no painting. */
function time(Component, length) {
	const samples = [];
	for (let r = 0; r < ROUNDS; r++) {
		const game = drive(Component, length);
		for (let i = 0; i < MOVES; i++) {
			game.steer();
			const start = performance.now();
			game.move();
			samples.push((performance.now() - start) * 1000);
		}
		game.destroy();
	}
	return round(median(samples));
}

for (const C of [Snake, Unkeyed]) time(C, 65); // warm up

const results = LENGTHS.map((length) => {
	const row = { length };
	for (const [name, C] of [['keyed', Snake], ['unkeyed', Unkeyed]]) {
		row[name] = { ...count(C, length), medianMicroseconds: time(C, length) };
	}
	return row;
});

const show = ({ mean, min, max }) => (min === max ? `${mean}` : `${mean} (${min}–${max})`);

console.log(`svelte ${version}, node ${process.version}, document: ${typeof document}\n`);
console.log('Renderer calls per move, mean (min–max)');
console.table(
	results.map((r) => ({
		length: r.length,
		'keyed writes': show(r.keyed.writes),
		'keyed reads': show(r.keyed.reads),
		'unkeyed writes': show(r.unkeyed.writes),
		'unkeyed reads': show(r.unkeyed.reads),
		'keyed µs': r.keyed.medianMicroseconds,
		'unkeyed µs': r.unkeyed.medianMicroseconds
	}))
);
console.log('Bytes written to the terminal per move (keyed)');
console.table(
	results.map((r) => ({
		length: r.length,
		'full repaint': show(r.keyed.fullBytes),
		'changed cells': show(r.keyed.diffBytes),
		ratio: `${round(r.keyed.fullBytes.mean / r.keyed.diffBytes.mean, 0)}×`
	}))
);
console.log('One keyed move:', results[0].keyed.typicalMove);
console.log('One unkeyed move at length 365:', results.at(-1).unkeyed.typicalMove);

writeFileSync(
	'bench/results.json',
	JSON.stringify({ svelte: version, node: process.version, moves: MOVES, results }, null, '\t') + '\n'
);
