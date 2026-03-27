import { writable } from 'svelte/store';

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

function getTimeOfDay(): TimeOfDay {
	const h = new Date().getHours();
	if (h >= 5 && h < 12) return 'morning';
	if (h >= 12 && h < 17) return 'afternoon';
	if (h >= 17 && h < 19) return 'evening';
	return 'night';
}

export const timeOfDay = writable<TimeOfDay>(getTimeOfDay());
