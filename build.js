import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { compile } from 'svelte/compiler';

const renderer = resolve('src/renderer.js');

/** Compile .svelte files. `customRenderer: null` gives the normal DOM output. */
const svelte = (customRenderer) => ({
	name: 'svelte',
	setup(b) {
		b.onLoad({ filter: /\.svelte$/ }, async ({ path, suffix }) => {
			let source = await readFile(path, 'utf8');

			// `Snake.svelte?unkeyed` is the same file with the {#each} key removed
			if (suffix === '?unkeyed') {
				const unkeyed = source.replace('as part (part.id)}', 'as part}');
				if (unkeyed === source) throw new Error('No {#each} key found to remove');
				source = unkeyed;
			}

			const { js } = compile(source, {
				filename: path,
				generate: 'client',
				...(customRenderer && { experimental: { customRenderer } })
			});
			return { contents: js.code, loader: 'js' };
		});
	}
});

const node = {
	bundle: true,
	format: 'esm',
	platform: 'node',
	plugins: [svelte(renderer)]
};

await Promise.all([
	build({
		...node,
		entryPoints: { terminal: 'src/terminal.js', bench: 'bench/bench.js', test: 'test/test.js' },
		outdir: 'dist',
		conditions: ['svelte-custom-renderer']
	}),
	// the same terminal app without the resolve condition, to show Svelte's error
	build({ ...node, entryPoints: ['src/terminal.js'], outfile: 'dist/broken.js' }),
	// the same component again, compiled for the DOM
	build({
		bundle: true,
		format: 'iife',
		entryPoints: ['src/web.js'],
		outfile: 'dist/web.js',
		plugins: [svelte(null)]
	})
]);
