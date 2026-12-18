// The same Snake.svelte, compiled for the DOM. <cell> becomes a real (unknown)
// HTML element, and CSS decides what it looks like.
import { mount } from 'svelte';
import Snake from './Snake.svelte';

const positions = Array.from(
	{ length: 30 },
	(_, i) => `cell[x="${i}"] { left: ${i * 20}px } cell[y="${i}"] { top: ${i * 20}px }`
);
document.head.append(Object.assign(document.createElement('style'), { textContent: positions.join('\n') }));

mount(Snake, { target: document.body });

const screen = document.querySelector('screen');
screen.tabIndex = 0;
screen.focus();
