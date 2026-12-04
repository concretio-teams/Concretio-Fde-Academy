// The FDE Program final assessment, marked by the server so a pass (and the certificate it earns) cannot be
// forged by editing saved progress. The exam covers the modules of the learner's plan: their goal decides the
// last module, and every question of those modules must be answered, so nobody can pick only easy questions.
import type { FinalState, Goal, Profile } from './progress.js';

/** Last module covered for each goal. The app's plan (src/lib/tracks.ts) reads the same numbers. */
export const GOAL_LAST_MODULE: Record<Goal, number> = { basics: 4, client: 8, career: 9 };
export const ALL_MODULES = 9;

/**
 * The last module of this learner's exam. The full exam until the plan questions are answered, on the Salesforce
 * program (its fixed path covers every module) and with "show everything"; otherwise the modules of their goal.
 */
export function finalScope(profile: Profile): number {
  if (!profile.done || profile.sf) return ALL_MODULES;
  return profile.goal ? GOAL_LAST_MODULE[profile.goal] ?? ALL_MODULES : ALL_MODULES;
}

export const moduleNumber = (id: string) => Number(/^m(\d+)$/.exec(id)?.[1] ?? NaN);

interface FinalQuestion { id: string; module: string; options: unknown[]; answer: number }

export type Graded = { ok: true; score: number; total: number; pct: number; passed: boolean; modules: number; results: Record<string, boolean> } | { ok: false; error: string };

/** The exam sizes a learner can sit: the modules of each goal, and the full exam. */
export const SCOPES = [...new Set([...Object.values(GOAL_LAST_MODULE), ALL_MODULES])].sort((a, b) => a - b);

/**
 * Marks one attempt. answers maps question id to the option picked. The set answered decides the exam's scope, and
 * it must be every question of Modules 1 to N for one of the SCOPES, so nobody can leave out the hard questions.
 * The scope is recorded, so a certificate says which modules it covers.
 */
export function gradeFinal(answers: unknown, questions: FinalQuestion[], passMark: number): Graded {
  if (typeof answers !== 'object' || answers === null || Array.isArray(answers)) return { ok: false, error: 'Send the answers as question id to option' };
  const a = answers as Record<string, unknown>;
  const byId = new Map(questions.map((q) => [q.id, q]));
  const keys = Object.keys(a);
  if (!keys.length || keys.length > questions.length || !keys.every((k) => byId.has(k))) return { ok: false, error: 'These answers do not match the exam' };
  const modules = Math.max(...keys.map((k) => moduleNumber(byId.get(k)!.module)));
  const scoped = questions.filter((q) => moduleNumber(q.module) <= modules);
  if (!SCOPES.includes(modules) || keys.length !== scoped.length) return { ok: false, error: 'Answer every question of your exam' };
  const results: Record<string, boolean> = {};
  for (const q of scoped) {
    const v = a[q.id];
    if (!Number.isInteger(v) || (v as number) < 0 || (v as number) >= q.options.length) return { ok: false, error: 'Each answer must be one of the options' };
    results[q.id] = v === q.answer;
  }
  const score = Object.values(results).filter(Boolean).length;
  const pct = Math.round((score / scoped.length) * 100);
  return { ok: true, score, total: scoped.length, pct, passed: pct >= passMark, modules, results };
}

/**
 * The stored result after an attempt. A pass is never lost. The newer attempt is kept when it passes and the old
 * one did not, covers more modules with the same outcome, or scores at least as well on the same modules.
 * A result saved by a browser (before the server marked exams) does not count and is replaced.
 */
export function nextFinal(prev: FinalState | null, g: { score: number; total: number; passed: boolean; modules: number }, at: number): FinalState {
  const old = prev?.server ? prev : null;
  const take = !old
    || (g.passed && !old.passed)
    || (g.passed === old.passed && (g.modules > (old.modules ?? 0) || (g.modules === (old.modules ?? 0) && g.score / g.total >= old.score / (old.total || 1))));
  const base = take ? { score: g.score, total: g.total, at, modules: g.modules } : { score: old!.score, total: old!.total, at: old!.at, modules: old!.modules };
  return { ...base, passed: g.passed || !!old?.passed, attempts: (old?.attempts ?? 0) + 1, server: true };
}

/** What the certificate says the learner passed. */
export const finalTitle = (modules: number | undefined) =>
  !modules || modules >= ALL_MODULES ? 'FDE Program: AI assisted engineering with Claude Code' : `FDE Program: AI assisted engineering with Claude Code, Modules 1 to ${modules}`;
