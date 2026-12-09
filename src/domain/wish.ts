import type { Wish } from './wishling';

/**
 * The wish as it reads after "I wish I would …".
 * start → the goal itself ("walk 10,000 steps a day"); stop → "stop doomscrolling".
 */
export function describeWish(wish: Wish): string {
  const goal = wish.goal.trim().replace(/[.!]+$/, '');
  if (goal.length === 0) return '…';
  if (wish.intent === 'start') return goal;
  return /^stop\b/i.test(goal) ? goal : `stop ${goal}`;
}
