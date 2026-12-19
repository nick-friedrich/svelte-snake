# svelte-snake

Snake in a terminal, written as a Svelte component. There is no browser and no DOM: a
[custom renderer](https://svelte.dev/docs/svelte/custom-renderers) decides what `<cell>` means.

Custom renderers are **experimental**. This project pins Svelte 5.61.1.

```sh
npm install
npm start          # play: arrow keys, space to restart, q to quit
npm run log        # show Svelte's renderer calls beside the game (needs 104 columns)
npm run unkeyed    # the same, with the key removed from {#each}
npm run broken     # what happens without the svelte-custom-renderer condition
npm run web        # the same Snake.svelte, compiled for the DOM
npm run bench      # measure; writes bench/results.json
npm test
```

Flags go after `--`, for example `npm run unkeyed -- --length 65`:
`--full` (repaint everything), `--log`, `--unkeyed`, `--length N`, `--speed MS`.

| File | What it does |
| --- | --- |
| `src/Snake.svelte` | the game |
| `src/renderer.js` | the renderer: a tree of plain objects |
| `src/paint.js` | tree → characters → escape codes |
| `src/terminal.js` | keyboard, call log, screen setup |
| `src/web.js` | mounts the same component in a page |

## Measurements

30 moves per snake on a 30×14 board: one row and one turn, no food eaten.
Svelte 5.61.1, Node 26.15.1.

| Length | Writes, keyed | Writes, unkeyed |
| ---: | ---: | ---: |
| 5 | 9 | 5 |
| 65 | 9 | 65 |
| 185 | 9 | 185 |
| 365 | 9 | 365 |

A write is a renderer call that creates or changes something. A keyed move also makes 4 read
calls (such as `getParent`) at every length; an unkeyed move makes none.

| Length | Full repaint | Changed cells only |
| ---: | ---: | ---: |
| 5 | 1,670 bytes | 31 bytes |
| 365 | 1,730 bytes | 32 bytes |

Those are mean bytes per move. Both painters still walk the whole tree in JavaScript; the second
one only sends less to the terminal.

`npm run bench` also times each move. That covers game logic, Svelte and the node tree, but not
painting, and varies by machine.

## License

[MIT](LICENSE)
