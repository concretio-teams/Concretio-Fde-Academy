// Course catalog, course home, lesson reader, course quiz and the profile page.
// The FDE Program is course 1: its card opens its own dashboard (#/fde), so nothing inside it changes.
import { useEffect, useState } from 'react';
import type { Course } from '../../shared/courses';
import type { CourseProgress } from '../../shared/progress';
import { roleOf, useAuth, type AuthUser } from '../lib/auth';
import { href } from '../lib/router';
import { overall } from '../lib/stats';
import { actions, useProgress } from '../lib/store';
import { Badge, Button, LinkButton, PageHead, Progress, Rich } from '../ui';
import { Icon } from '../ui/icons';

interface CourseCard { id: string; slug: string; title: string; summary: string; status: Course['status']; builtin: boolean; lessons: number | null; questions: number | null; updatedAt: number; publishedAt: number | null }

type Load<T> = { state: 'loading' } | { state: 'error'; error: string } | { state: 'ok'; data: T };

/** GET a JSON API route; returns a loading, error or ok state for the page. */
function useApi<T>(url: string, pick: (j: any) => T): Load<T> {
  const [s, set] = useState<Load<T>>({ state: 'loading' });
  useEffect(() => {
    let live = true;
    set({ state: 'loading' });
    fetch(url, { credentials: 'same-origin' })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        if (!live) return;
        if (!r.ok) set({ state: 'error', error: r.status === 404 ? 'not-found' : j.error || `Could not load (${r.status})` });
        else set({ state: 'ok', data: pick(j) });
      })
      .catch(() => live && set({ state: 'error', error: 'The server is not reachable. Check your connection and refresh.' }));
    return () => { live = false; };
  }, [url]);
  return s;
}

/** Percent done of an admin-made course: each lesson counts once, the quiz (if any) counts as one more step. */
export function coursePct(c: Pick<CourseCard, 'lessons' | 'questions'>, p: CourseProgress | undefined, lessonIds?: string[]) {
  const lessons = c.lessons ?? 0;
  const steps = lessons + (c.questions ? 1 : 0);
  if (!steps || !p) return 0;
  const done = (lessonIds ? lessonIds.filter((id) => p.lessons[id]).length : Math.min(Object.keys(p.lessons).length, lessons)) + (c.questions && p.quiz?.passed ? 1 : 0);
  return Math.round((done / steps) * 100);
}

const STATUS_TONE = { draft: 'warn', published: 'ok', archived: undefined } as const;
const STATUS_LABEL = { draft: 'Draft', published: 'Published', archived: 'Archived' } as const;

function Problem({ error, what }: { error: string; what: string }) {
  return (
    <div className="card stack">
      <b>{error === 'not-found' ? `This ${what} does not exist or is not published yet.` : error}</b>
      <div><LinkButton href="#/" size="sm">Back to Home</LinkButton></div>
    </div>
  );
}

/** Published courses for the menu. Loaded once per page load and shared by every caller. */
let menuCourses: Promise<CourseCard[]> | null = null;
export function useMenuCourses(enabled: boolean): CourseCard[] {
  const [list, setList] = useState<CourseCard[]>([]);
  useEffect(() => {
    if (!enabled) return;
    menuCourses ??= fetch('/api/courses', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : { courses: [] }))
      .then((j) => ((j.courses ?? []) as CourseCard[]).filter((c) => c.status === 'published'))
      .catch(() => { menuCourses = null; return []; });
    let live = true;
    void menuCourses.then((l) => live && setList(l));
    return () => { live = false; };
  }, [enabled]);
  return list;
}

/* ---------------- Catalog ---------------- */
export function CatalogPage() {
  const p = useProgress();
  const auth = useAuth();
  const admin = roleOf(auth.user) === 'admin';
  const res = useApi('/api/courses', (j) => (j.courses ?? []) as CourseCard[]);
  const [q, setQ] = useState('');
  const fde = overall(p).pct;

  // With no API (static hosting), the FDE course still works from this browser.
  const list: CourseCard[] = res.state === 'ok' ? res.data
    : [{ id: 'fde', slug: 'fde', title: 'FDE Program', summary: 'AI assisted engineering with Claude Code.', status: 'published', builtin: true, lessons: null, questions: null, updatedAt: 0, publishedAt: 0 }];
  const n = q.trim().toLowerCase();
  const shown = list.filter((c) => !n || (c.title + ' ' + c.summary).toLowerCase().includes(n));
  const mine = (c: CourseCard) => (c.builtin ? fde : coursePct(c, p.courses[c.id]));

  return (
    <div className="stack">
      <PageHead kicker="Concretio Academy" title={auth.user?.name ? `Welcome, ${auth.user.name.split(' ')[0]}` : 'Your courses'}>Every course open to you. Pick one to start or carry on where you left off.</PageHead>
      {res.state === 'error' && <p className="muted">Could not load the full list: {res.error} Showing the FDE Program only.</p>}
      <div className="row">
        <input className="input catq" type="search" placeholder="Search courses" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search courses" />
        {admin && <span className="muted catnote">Admins also see drafts and archived courses here.</span>}
      </div>
      {res.state === 'loading' && <p className="muted">Loading courses...</p>}
      <div className="grid c2">
        {shown.map((c) => {
          const pct = mine(c);
          return (
            <a key={c.id} className="card click coursecard" href={c.builtin ? '#/fde' : href('courses', c.slug)}>
              <div className="row cc-top">
                <span className="cc-icon" aria-hidden="true"><Icon name={c.builtin ? 'award' : 'book'} /></span>
                {c.builtin && <Badge tone="accent">Course 1</Badge>}
                {c.status !== 'published' && <Badge tone={STATUS_TONE[c.status]}>{STATUS_LABEL[c.status]}</Badge>}
              </div>
              <h3>{c.title}</h3>
              <p className="muted">{c.summary || 'No summary yet.'}</p>
              <div className="cc-meta muted">
                {c.builtin ? 'Opens the FDE dashboard' : `${c.lessons ?? 0} lesson${c.lessons === 1 ? '' : 's'}${c.questions ? `, quiz of ${c.questions}` : ''}`}
              </div>
              <div className="cc-prog"><Progress value={pct} tone={pct === 100 ? 'ok' : undefined} /><span>{pct === 100 ? 'Done' : pct ? `${pct}%` : 'Not started'}</span></div>
            </a>
          );
        })}
      </div>
      {res.state === 'ok' && shown.length === 0 && <p className="muted">No course matches "{q}".</p>}
    </div>
  );
}

/* ---------------- One course: home, lesson, quiz ---------------- */
export function CoursePage({ slug, part, sub }: { slug: string; part?: string; sub?: string }) {
  const res = useApi(`/api/courses/${encodeURIComponent(slug)}`, (j) => j.course as Course);
  useEffect(() => { if (slug === 'fde') window.location.hash = '#/fde'; }, [slug]);
  if (res.state === 'loading') return <p className="muted">Loading the course...</p>;
  if (res.state === 'error') return <Problem error={res.error} what="course" />;
  const c = res.data;
  if (!c.body) return null; // FDE: redirected above
  if (part === 'lesson' && sub) return <LessonView c={c} lessonId={sub} />;
  if (part === 'quiz') return <QuizView c={c} />;
  return <CourseHome c={c} />;
}

function Crumbs({ c, here }: { c: Course; here?: string }) {
  return (
    <nav className="crumbs muted" aria-label="Breadcrumb">
      <a href="#/">Home</a> / {here ? <><a href={href('courses', c.slug)}>{c.title}</a> / <span>{here}</span></> : <span>{c.title}</span>}
    </nav>
  );
}

function CourseHome({ c }: { c: Course }) {
  const p = useProgress();
  const cp = p.courses[c.id];
  const body = c.body!;
  const ids = body.lessons.map((l) => l.id);
  const pct = coursePct({ lessons: ids.length, questions: body.quiz.length }, cp, ids);
  const next = body.lessons.find((l) => !cp?.lessons[l.id]);
  return (
    <div className="stack">
      <Crumbs c={c} />
      <PageHead kicker={c.status === 'published' ? 'Course' : STATUS_LABEL[c.status]} title={c.title}>{c.summary}</PageHead>
      {c.status === 'archived' && <div className="card notice">This course is archived. You can still read it, but the quiz is closed.</div>}
      {c.status === 'draft' && <div className="card notice">Draft: only admins can see this course.</div>}
      <div className="card stack">
        <div className="cc-prog big"><Progress value={pct} tone={pct === 100 ? 'ok' : undefined} /><span>{pct}% complete</span></div>
        <div className="row">
          {next ? <LinkButton variant="primary" href={href('courses', c.slug, 'lesson', next.id)}>{cp && Object.keys(cp.lessons).length ? 'Continue' : 'Start'}: {next.title}</LinkButton>
            : body.quiz.length && !cp?.quiz?.passed && c.status === 'published' ? <LinkButton variant="primary" href={href('courses', c.slug, 'quiz')}>Take the quiz</LinkButton>
            : <Badge tone="ok">All lessons done</Badge>}
        </div>
      </div>
      <ol className="lessonlist">
        {body.lessons.map((l, i) => {
          const done = !!cp?.lessons[l.id];
          return (
            <li key={l.id}>
              <a href={href('courses', c.slug, 'lesson', l.id)} className={done ? 'done' : ''}>
                <span className="ll-n" aria-hidden="true">{done ? <Icon name="check" size={16} /> : i + 1}</span>
                <span className="ll-t">{l.title}</span>
                <span className="muted ll-s">{done ? 'Done' : ''}</span>
              </a>
            </li>
          );
        })}
        {body.quiz.length > 0 && (
          <li>
            <a href={href('courses', c.slug, 'quiz')} className={cp?.quiz?.passed ? 'done' : ''}>
              <span className="ll-n" aria-hidden="true">{cp?.quiz?.passed ? <Icon name="check" size={16} /> : <Icon name="help" size={16} />}</span>
              <span className="ll-t">Quiz: {body.quiz.length} question{body.quiz.length === 1 ? '' : 's'}, pass mark {body.passMark}%</span>
              <span className="muted ll-s">{cp?.quiz ? `Best ${cp.quiz.best} of ${cp.quiz.total}${cp.quiz.passed ? ', passed' : ''}` : ''}</span>
            </a>
          </li>
        )}
      </ol>
    </div>
  );
}

function LessonView({ c, lessonId }: { c: Course; lessonId: string }) {
  const p = useProgress();
  const auth = useAuth();
  const lessons = c.body!.lessons;
  const i = lessons.findIndex((l) => l.id === lessonId);
  if (i < 0) return <Problem error="not-found" what="lesson" />;
  const l = lessons[i]!;
  const done = !!p.courses[c.id]?.lessons[l.id];
  const prev = lessons[i - 1], next = lessons[i + 1];
  const quiz = c.body!.quiz.length > 0;
  return (
    <div className="stack">
      <Crumbs c={c} here={`Lesson ${i + 1} of ${lessons.length}`} />
      <PageHead kicker={`Lesson ${i + 1}`} title={l.title} />
      <article className="card">{l.body.trim() ? <Rich md={l.body} /> : <p className="muted">This lesson has no text yet.</p>}</article>
      <div className="row lessonnav">
        {prev ? <LinkButton href={href('courses', c.slug, 'lesson', prev.id)}>Previous</LinkButton> : <LinkButton href={href('courses', c.slug)}>Course home</LinkButton>}
        <span className="grow" />
        {done ? <Badge tone="ok">Done</Badge>
          : auth.status === 'user' && <Button variant="primary" onClick={() => actions.markCourseLesson(c.id, l.id, l.title)}>Mark as done</Button>}
        {next ? <LinkButton href={href('courses', c.slug, 'lesson', next.id)}>Next lesson</LinkButton>
          : quiz ? <LinkButton href={href('courses', c.slug, 'quiz')}>Go to the quiz</LinkButton>
          : <LinkButton href={href('courses', c.slug)}>Finish</LinkButton>}
      </div>
    </div>
  );
}

interface Graded { score: number; total: number; passMark: number; passed: boolean; results: boolean[]; progress: CourseProgress }

function QuizView({ c }: { c: Course }) {
  const p = useProgress();
  const quiz = c.body!.quiz;
  const [answers, setAnswers] = useState<number[]>(() => quiz.map(() => -1));
  const [result, setResult] = useState<Graded | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const best = p.courses[c.id]?.quiz;
  if (!quiz.length) return <Problem error="This course has no quiz." what="quiz" />;
  const open = c.status === 'published';
  const left = answers.filter((a) => a < 0).length;

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      const r = await fetch(`/api/courses/${encodeURIComponent(c.slug)}/quiz`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ answers }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(j.error || `Could not submit (${r.status})`); return; }
      setResult(j as Graded);
      if (j.progress?.quiz) actions.setCourseQuiz(c.id, j.progress.quiz, c.title, j.score, j.total);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    } catch { setErr('The server is not reachable. Your answers are still here; try again.'); }
    finally { setBusy(false); }
  };
  const retry = () => { setResult(null); setAnswers(quiz.map(() => -1)); };

  return (
    <div className="stack">
      <Crumbs c={c} here="Quiz" />
      <PageHead kicker="Quiz" title={c.title}>{quiz.length} question{quiz.length === 1 ? '' : 's'}. You pass with {c.body!.passMark}% or more. Your answers are marked by the server.</PageHead>
      {best && !result && <p className="muted">Your best so far: {best.best} of {best.total}{best.passed ? ' (passed)' : ''}, {best.attempts} attempt{best.attempts === 1 ? '' : 's'}.</p>}
      {!open && <div className="card notice">This course is {c.status}, so the quiz is closed.</div>}
      {result && (
        <div className={`card quizresult ${result.passed ? 'pass' : 'fail'}`} role="status">
          <b>{result.passed ? 'Passed' : 'Not passed yet'}: {result.score} of {result.total} ({Math.round((result.score / result.total) * 100)}%)</b>
          <span className="muted">{result.passed ? 'Well done. Your result is saved.' : `You need ${result.passMark}%. Read the lessons again and retry.`}</span>
          <div className="row"><Button onClick={retry}>Try again</Button><LinkButton href={href('courses', c.slug)}>Course home</LinkButton></div>
        </div>
      )}
      {quiz.map((q, qi) => (
        <fieldset key={q.id} className="card quizq">
          <legend><b>{qi + 1}. {q.q}</b>{result && <span className={result.results[qi] ? 'qok' : 'qbad'}>{result.results[qi] ? 'Right' : 'Wrong'}</span>}</legend>
          {q.options.map((o, oi) => (
            <button key={oi} type="button" disabled={!!result || !open}
              className={`opt${answers[qi] === oi ? ' sel' : ''}${result && answers[qi] === oi ? (result.results[qi] ? ' right' : ' wrong') : ''}`}
              aria-pressed={answers[qi] === oi}
              onClick={() => setAnswers((a) => a.map((x, k) => (k === qi ? oi : x)))}>{o}</button>
          ))}
        </fieldset>
      ))}
      {!result && open && (
        <div className="row">
          <Button variant="primary" disabled={busy || left > 0} onClick={() => void submit()}>{busy ? 'Marking...' : 'Submit answers'}</Button>
          {left > 0 && <span className="muted">{left} question{left === 1 ? '' : 's'} left to answer</span>}
          {err && <span className="warnText" role="alert">{err}</span>}
        </div>
      )}
    </div>
  );
}

/* ---------------- Profile ---------------- */
interface ProfileData { user: AuthUser; joined: number; manager: { name: string; email: string } | null; reports: number; signIn: 'google' | 'password' }
const ROLE_TEXT = {
  admin: ['Admin', 'You manage members, roles, teams and courses.'],
  manager: ['Manager', 'You follow the progress of the people who report to you.'],
  learner: ['Learner', 'You take courses and track your own progress.'],
} as const;

export function ProfilePage() {
  const p = useProgress();
  const res = useApi('/api/profile', (j) => j as ProfileData);
  const courses = useApi('/api/courses', (j) => (j.courses ?? []) as CourseCard[]);
  if (res.state === 'loading') return <p className="muted">Loading your profile...</p>;
  if (res.state === 'error') return <div className="card stack"><b>{res.error}</b><div><LinkButton href="#/login" size="sm">Account and sign in</LinkButton></div></div>;
  const { user: u, joined, manager, reports, signIn } = res.data;
  const role = roleOf(u);
  const mine = courses.state === 'ok' ? courses.data.filter((c) => c.builtin || p.courses[c.id]) : [];
  return (
    <div className="stack">
      <PageHead kicker="My profile" title={u.name} />
      <div className="grid c2">
        <div className="card stack profcard">
          <div className="row"><span className="avatar big" aria-hidden="true">{(u.name || u.email)[0]!.toUpperCase()}</span><div><b>{u.name}</b><div className="muted">{u.email}</div></div></div>
          <dl className="kv">
            <dt>Role</dt><dd><Badge tone="accent">{ROLE_TEXT[role][0]}</Badge> <span className="muted">{ROLE_TEXT[role][1]}</span></dd>
            <dt>Reports to</dt><dd>{manager ? <>{manager.name} <span className="muted">({manager.email})</span></> : <span className="muted">No manager set</span>}</dd>
            {role !== 'learner' && <><dt>Direct reports</dt><dd>{reports} {reports > 0 && <a href="#/admin">View team</a>}</dd></>}
            <dt>Member since</dt><dd>{joined ? new Date(joined).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Unknown'}</dd>
            <dt>Signs in with</dt><dd>{signIn === 'google' ? 'Google' : 'Email and password'}</dd>
          </dl>
          <div className="row"><LinkButton href="#/login" size="sm">Account, sync and sign out</LinkButton><LinkButton href="#/setup" size="sm">My plan and answers</LinkButton></div>
          <p className="muted small">Only an admin can change your role or manager.</p>
        </div>
        <div className="card stack">
          <b>My courses</b>
          {courses.state === 'loading' && <span className="muted">Loading...</span>}
          {mine.map((c) => {
            const pct = c.builtin ? overall(p).pct : coursePct(c, p.courses[c.id]);
            return (
              <a key={c.id} className="mycourse" href={c.builtin ? '#/fde' : href('courses', c.slug)}>
                <span>{c.title}</span>
                <div className="cc-prog"><Progress value={pct} tone={pct === 100 ? 'ok' : undefined} /><span>{pct}%</span></div>
              </a>
            );
          })}
          <LinkButton href="#/" size="sm">Browse all courses</LinkButton>
        </div>
      </div>
    </div>
  );
}
