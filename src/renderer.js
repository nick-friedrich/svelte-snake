import { createRenderer } from 'svelte/renderer';

/** Called with (method, ...details) each time Svelte calls the renderer. */
let listener = () => {};
export const onCall = (fn) => (listener = fn);

/** Methods that change something. The others only read the tree. */
export const writes = new Set([
	'createFragment',
	'createElement',
	'createText',
	'createComment',
	'setText',
	'setAttribute',
	'removeAttribute',
	'insert',
	'remove',
	'addEventListener',
	'removeEventListener'
]);

const detach = (node) => {
	if (!node.parent) return;
	const siblings = node.parent.children;
	siblings.splice(siblings.indexOf(node), 1);
	node.parent = null;
};

const methods = {
	createFragment: () => ({ type: 'fragment', children: [], parent: null }),
	createElement: (name) => ({
		type: 'element',
		name,
		attributes: {},
		listeners: {},
		children: [],
		parent: null
	}),
	createText: (data) => ({ type: 'text', data, parent: null }),
	createComment: (data) => ({ type: 'comment', data, parent: null }),

	getNodeType: (node) => node.type,
	getText: (node) => node.data,
	setText(node, text) {
		node.data = text;
	},

	getAttribute: (element, name) => element.attributes[name] ?? null,
	hasAttribute: (element, name) => name in element.attributes,
	setAttribute(element, name, value) {
		element.attributes[name] = value;
	},
	removeAttribute(element, name) {
		delete element.attributes[name];
	},

	getParent: (node) => node.parent,
	getFirstChild: (node) => node.children?.[0] ?? null,
	getLastChild: (node) => node.children?.at(-1) ?? null,
	getNextSibling(node) {
		const siblings = node.parent?.children ?? [];
		return siblings[siblings.indexOf(node) + 1] ?? null;
	},

	insert(parent, node, anchor) {
		// inserting a fragment moves its children and leaves it empty
		const nodes = node.type === 'fragment' ? [...node.children] : [node];
		nodes.forEach(detach);

		const index = anchor ? parent.children.indexOf(anchor) : parent.children.length;
		parent.children.splice(index, 0, ...nodes);
		for (const child of nodes) child.parent = parent;
	},
	remove: detach,

	addEventListener(element, type, handler) {
		(element.listeners[type] ??= new Set()).add(handler);
	},
	removeEventListener(element, type, handler) {
		element.listeners[type]?.delete(handler);
	}
};

// Report every call, then do the work.
const reported = Object.fromEntries(
	Object.entries(methods).map(([name, method]) => [
		name,
		(...args) => {
			listener(name, ...args);
			return method(...args);
		}
	])
);

export default createRenderer(reported);

/** All elements with this name below `node`. */
export function find(node, name) {
	const found = node.name === name ? [node] : [];
	for (const child of node.children ?? []) found.push(...find(child, name));
	return found;
}

export const textOf = (node) =>
	node.type === 'text' ? node.data : (node.children ?? []).map(textOf).join('');

/** Send an event to every element that listens for it. */
export function dispatch(node, type, event) {
	for (const handler of node.listeners?.[type] ?? []) handler(event);
	for (const child of node.children ?? []) dispatch(child, type, event);
}
