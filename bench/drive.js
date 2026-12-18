import { flushSync, mount, unmount } from 'svelte';
import { HEIGHT, WIDTH, lyingOnPath, path } from '../src/path.js';
import renderer, { dispatch } from '../src/renderer.js';

/** Mount a snake of `length` lying on the path, and steer it along the path. */
export function drive(Component, length) {
	const root = renderer.createFragment();
	const app = mount(Component, {
		target: root,
		renderer,
		props: {
			speed: 0,
			width: WIDTH,
			height: HEIGHT,
			start: lyingOnPath(length),
			firstFood: path.at(-1) // never reached
		}
	});
	flushSync();

	let head = length - 1;

	const steer = () => {
		const from = path[head];
		const to = path[++head];
		const key = to.y > from.y ? 'ArrowDown' : to.x > from.x ? 'ArrowRight' : 'ArrowLeft';
		dispatch(root, 'keydown', { key });
	};
	const move = () => {
		app.tick();
		flushSync();
	};

	return { root, steer, move, step: () => (steer(), move()), destroy: () => unmount(app) };
}
