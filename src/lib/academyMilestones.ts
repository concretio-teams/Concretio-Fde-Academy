import { modules } from '../content';
import { DAY1_ASSIGNMENT, type Earned, type MilestoneDef } from '../../shared/milestones';
import { achievements } from '../pages/Overview';
import { celebrate } from './celebrate';
import { moduleStats } from './stats';
import { getProgress, onProgressChange, type Progress } from './store';

/** Everything a Claude academy learner has earned: the achievements, each finished module, the Day 1 proof and the final. */
export function academyEarned(p: Progress): Earned[] {
  const out: Earned[] = [];
  const add = (def: MilestoneDef, at = 1) => out.push({ def, at });
  for (const a of achievements(p)) {
    if (a.got && a.id !== 'cert') add({ id: 'a-' + a.id, title: a.name, desc: a.desc, kind: 'badge', ids: [] });
  }
  if (p.assignments[DAY1_ASSIGNMENT]?.done) add({ id: 'day1', title: 'Day 1 proof', desc: 'Ran Claude Code on your own machine and pasted the real output', kind: 'badge', ids: [] }, p.assignments[DAY1_ASSIGNMENT].at ?? 1);
  for (const m of modules) {
    if (moduleStats(p, m).complete) add({ id: 'mod-' + m.number, title: `Module ${m.number} complete`, desc: m.title, kind: 'module', ids: [] });
  }
  if (p.final?.passed) add({ id: 'final', title: 'Final assessment passed', desc: 'Passed the Claude Code FDE final assessment', kind: 'final', cert: 'final', ids: [] }, p.final.at || 1);
  return out;
}

let started = false;
/**
 * Celebrate academy milestones the moment the learner earns one. Only changes the learner makes themselves count:
 * progress loaded from the account is silent, so signing in on a new device never replays old celebrations.
 */
export function startAcademyWatch() {
  if (started) return;
  started = true;
  let prev = academyEarned(getProgress());
  onProgressChange((s, silent) => {
    const now = academyEarned(s);
    if (!silent) {
      const had = new Set(prev.map((e) => e.def.id));
      celebrate(now.filter((e) => !had.has(e.def.id)));
    }
    prev = now;
  });
}
