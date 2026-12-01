import { useSyncExternalStore } from 'react';
import type { Earned } from '../../shared/milestones';

// A queue of celebrations. One tick can earn several milestones at once (a level plus the badges that came with it);
// they are shown as one popup, the biggest first, with the rest listed under it.
export interface Celebration { main: Earned; also: Earned[] }
let queue: Celebration[] = [];
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function celebrate(list: Earned[]) {
  if (!list.length) return;
  const sorted = [...list].sort((a, b) => Number(b.def.kind !== 'badge') - Number(a.def.kind !== 'badge'));
  queue = [...queue, { main: sorted[0], also: sorted.slice(1) }];
  emit();
}
export const dismissCelebration = () => { queue = queue.slice(1); emit(); };

export const useCelebration = (): { current: Celebration | null; waiting: number } => {
  const q = useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, () => queue);
  return { current: q[0] ?? null, waiting: Math.max(0, q.length - 1) };
};
