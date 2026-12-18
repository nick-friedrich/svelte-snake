<script>
	let {
		width = 30,
		height = 14,
		speed = 110,
		start = [10, 9, 8, 7, 6].map((x) => ({ x, y: 7 })),
		firstFood = { x: 20, y: 7 }
	} = $props();

	const directions = {
		ArrowUp: { x: 0, y: -1 },
		ArrowDown: { x: 0, y: 1 },
		ArrowLeft: { x: -1, y: 0 },
		ArrowRight: { x: 1, y: 0 }
	};

	let nextId = 0;
	let snake = $state.raw([]);
	let food = $state.raw(null);
	let dead = $state(false);
	let score = $derived(snake.length - start.length);
	let status = $derived(`score ${score}` + (dead ? ' · game over · space to restart' : ''));

	let direction; // where the next tick goes
	let moved; // where the last tick went

	restart();

	function restart() {
		snake = start.map((part) => ({ ...part, id: nextId++ }));
		food = firstFood;
		direction = moved = directions.ArrowRight;
		dead = false;
	}

	function onkeydown({ key }) {
		if (key === ' ' && dead) restart();

		const next = directions[key];
		// the snake can't turn back into its own neck
		if (next && next.x !== -moved.x) direction = next;
	}

	const hits = (a) => (b) => a.x === b.x && a.y === b.y;

	function randomFood() {
		const free = [];
		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				if (!snake.some(hits({ x, y }))) free.push({ x, y });
			}
		}
		return free[Math.floor(Math.random() * free.length)] ?? null;
	}

	export function tick() {
		if (dead) return;

		const head = { id: nextId++, x: snake[0].x + direction.x, y: snake[0].y + direction.y };
		const ate = food !== null && hits(head)(food);
		const body = ate ? snake : snake.slice(0, -1);
		moved = direction;

		const outside = head.x < 0 || head.y < 0 || head.x >= width || head.y >= height;
		if (outside || body.some(hits(head))) {
			dead = true;
			return;
		}

		snake = [head, ...body];
		if (ate) food = randomFood();
	}

	$effect(() => {
		if (!speed) return;
		const timer = setInterval(tick, speed);
		return () => clearInterval(timer);
	});
</script>

<screen {width} {height} {onkeydown}>
	{#each snake as part (part.id)}
		<cell x={part.x} y={part.y} color="green"></cell>
	{/each}

	{#if food}
		<cell x={food.x} y={food.y} color="red"></cell>
	{/if}

	<status>{status}</status>
</screen>
