import assert from 'node:assert/strict';
import { test } from 'node:test';
import { flushSync, mount, unmount } from 'svelte';
import Snake from '../src/Snake.svelte';
import Unkeyed from '../src/Snake.svelte?unkeyed';
import { drive } from '../bench/drive.js';
import { encode, rasterize } from '../src/paint.js';
import renderer, { dispatch, find, textOf } from '../src/renderer.js';

function play(props) {
	const root = renderer.createFragment();
	const app = mount(Snake, { target: root, renderer, props: { speed: 0, ...props } });
	flushSync();
	return {
		press: (key) => (dispatch(root, 'keydown', { key }), flushSync()),
		tick: () => (app.tick(), flushSync()),
		green: () => find(root, 'cell').filter((c) => c.attributes.color === 'green').map((c) => [c.attributes.x, c.attributes.y]),
		red: () => find(root, 'cell').filter((c) => c.attributes.color === 'red').length,
		status: () => textOf(find(root, 'status')[0]),
		destroy: () => (unmount(app), root)
	};
}

/** A minimal terminal: enough to replay what encode() writes. */
function replay(grid, output) {
	let x = 0, y = 0, style = '';
	for (const [token, row, col] of output.matchAll(/\x1b\[(\d+);(\d+)H|\x1b\[\d+m|[^\x1b]/gu)) {
		if (row) [x, y] = [col - 1, row - 1];
		else if (token === '\x1b[0m') style = '';
		else if (token[0] === '\x1b') style = token;
		else (grid[y] ??= [])[x++] = { char: token, style };
	}
	return grid;
}

test('there is no DOM', () => assert.equal(typeof document, 'undefined'));

test('moves and turns', () => {
	const game = play();
	game.tick();
	assert.deepEqual(game.green()[0], [11, 7]);
	game.press('ArrowUp');
	game.tick();
	assert.deepEqual(game.green()[0], [11, 6]);
	assert.equal(game.green().length, 5);
});

test('cannot reverse, even with two keys in one tick', () => {
	const game = play();
	game.press('ArrowUp');
	game.press('ArrowLeft');
	game.tick();
	assert.deepEqual(game.green()[0], [10, 6]);
	assert.equal(game.status(), 'score 0');
});

test('cannot reverse vertically', () => {
	const game = play();
	game.press('ArrowUp');
	game.tick();
	game.press('ArrowDown');
	game.tick();
	assert.deepEqual(game.green()[0], [10, 5]);
});

test('eats, grows and scores', () => {
	const game = play({ firstFood: { x: 11, y: 7 } });
	game.tick();
	assert.equal(game.green().length, 6);
	assert.equal(game.red(), 1);
	assert.equal(game.status(), 'score 1');
});

test('dies at the wall and restarts', () => {
	const game = play({ firstFood: { x: 0, y: 0 } });
	for (let i = 0; i < 25; i++) game.tick();
	assert.match(game.status(), /game over/);
	assert.deepEqual(game.green()[0], [29, 7]);
	game.press(' ');
	assert.equal(game.status(), 'score 0');
	assert.deepEqual(game.green()[0], [10, 7]);
});

test('unmount empties the tree', () => assert.deepEqual(play().destroy().children, []));

for (const [name, C] of [['keyed', Snake], ['unkeyed', Unkeyed]]) {
	test(`${name}: changed cells give the same screen as a full repaint`, () => {
		const game = drive(C, 65);
		let previous = null;
		const terminal = [];
		for (let i = 0; i < 60; i++) {
			game.step();
			const rows = rasterize(game.root);
			replay(terminal, encode(rows, previous));
			assert.deepEqual(terminal, rows);
			assert.deepEqual(replay([], encode(rows)), rows);
			previous = rows;
		}
	});
}
