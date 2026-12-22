'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronRight,
  CloudCheck,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderClosed,
  Info,
  Layers,
  ArrowUp,
  CircleHelp,
  Menu,
  PanelsTopLeft,
  LoaderCircle,
  Paperclip,
  Pencil,
  Plus,
  RefreshCw,
  ClipboardList,
  ShieldAlert,
  Sparkles,
  Trash2,
  UsersRound,
  X,
} from 'lucide-react';
import ProductDemo from './ProductDemo';
import Report from './Report';
import { BriefEditor, ExportBrief } from './BriefEditor';
import { clientBrief } from '@/lib/brief';
import FollowUp from './FollowUp';
import { alignmentFields, report, updateScope } from '@/lib/report';
import ReviewLinks from './ReviewLinks';
import Signoff, { useApproval } from './Signoff';
import { closeSignoff } from '@/lib/signoff';
import CompareScope from './CompareScope';
import WorkspaceBackup from './WorkspaceBackup';
import { migrateProject, newVersion, hasManualWork } from '@/lib/workspace';
import {
  Analysis,
  examples,
  detachReview,
  ReviewAccess,
  Project,
  projectScope,
  projectTitle,
  Status,
} from '@/lib/model';
import { UserRound } from 'lucide-react';
import Templates, { type SavedTemplate } from './Templates';
import { Logo, Modal } from './Common';
import Simulator from './Simulator';
import { Alignment, Findings, Premortem } from './Insights';

const tabs = [
  ['Brief report', FileText],
  ['Scope simulator', Layers],
  ['Alignment', UsersRound],
  ['Pre-mortem', ShieldAlert],
] as const;
const types = ['Confirmed', 'Unclear', 'Missing'] as const;
const key = 'briefready:workspace:v1';
type Panel =
  | 'Projects'
  | 'Templates'
  | 'Help'
  | 'Share with client'
  | 'Export brief'
  | 'Edit brief'
  | 'Client questions'
  | 'Copy manually'
  | 'Review links'
  | 'Compare scope'
  | 'Client sign-off'
  | 'Reanalyze brief'
  | 'Rename project'
  | 'Google Form'
  | 'Review findings'
  | 'Brief readiness'
  | 'New project'
  | 'Delete project'
  | 'Profile';
const uid = () => crypto.randomUUID();
function makeProject(id: string, name: string, analysis: Analysis | null): Project {
  return { id, name, analysis, draft: analysis?.text || '', answers: {}, tier: 1 };
}

const blank = (id: string) => ({ ...makeProject(id, 'Untitled project', null), autoName: true });
const isProject = (item: Project) => !item.autoName || !!item.analysis || !!item.draft.trim();

function Avatar({ name }: { name: string }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join('')
    .toUpperCase();
  return (
    <span className="avatar" aria-hidden="true">
      {initials || <UserRound size={18} />}
    </span>
  );
}

function useBriefPosition(docked: boolean) {
  const card = useRef<HTMLElement>(null);
  const [settled, setSettled] = useState(false);

  // Start moving at submission. Reveal results only after both the move and the API finish.
  useLayoutEffect(() => {
    const motion = card.current?.getAnimations?.() ?? [];
    if (!docked || !motion.length) {
      setSettled(docked);
      return;
    }
    let active = true;
    Promise.allSettled(motion.map((animation) => animation.finished)).then(() => {
      if (active) setSettled(true);
    });
    return () => {
      active = false;
    };
  }, [docked]);
  return { card, settled };
}

function ReadinessScore({ score }: { score: number }) {
  const current = useRef(0);
  const [value, setValue] = useState(0);
  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      current.current = score;
      setValue(score);
      return;
    }
    const start = performance.now();
    const from = current.current;
    const tick = (time: number) => {
      const progress = Math.max(0, Math.min(1, (time - start) / 700));
      current.current = Math.round(score + (from - score) * (1 - progress) ** 3);
      setValue(current.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    let frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [score]);
  return (
    <div className="score-ring" role="meter" aria-label="Brief readiness" aria-valuenow={score}>
      <svg viewBox="0 0 112 112" aria-hidden="true">
        <circle cx="56" cy="56" r="50" />
        <circle cx="56" cy="56" r="50" pathLength="100" strokeDasharray={`${value} 100`} />
      </svg>
      <strong>{value}%</strong>
    </div>
  );
}

export default function Workspace() {
  const [aiEnabled, setAiEnabled] = useState<boolean>();
  useEffect(() => {
    // Ask the analysis service, not the frontend build, which provider is enabled.
    const controller = new AbortController();
    fetch('/api/health', { cache: 'no-store', signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((info) => {
        if (typeof info?.aiEnabled === 'boolean') setAiEnabled(info.aiEnabled);
      })
      .catch(() => {
        /* The workspace still loads while the API is waking up. */
      });
    return () => controller.abort();
  }, []);
  const [projects, setProjects] = useState<Project[]>([blank('first')]);
  const [templates, setTemplates] = useState<SavedTemplate[]>([]);
  const [ready, setReady] = useState(false),
    [saved, setSaved] = useState(true),
    [busy, setBusy] = useState(false);
  const [tab, setTab] = useState(0),
    [panel, open] = useState<Panel | null>(null),
    [filter, setFilter] = useState<Status>();
  const [name, setName] = useState(''),
    [deleting, setDeleting] = useState(''),
    [profile, setProfile] = useState('');
  const [toast, notify] = useState(''),
    [linkBusy, setLinkBusy] = useState(false),
    [failed, setFailed] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const p = projects[0],
    a = p.analysis,
    dirty = a && a.text !== p.draft.trim();
  const docked = busy || !!a;
  const { card, settled } = useBriefPosition(docked);
  const analyzing = busy || (docked && !settled);
  const Heading = a && settled ? 'h2' : 'h1';
  const update = (patch: Partial<Project>) =>
    setProjects((list) => list.map((item) => (item.id === p.id ? { ...item, ...patch } : item)));
  const close = () => open(null);
  const [focus, setFocus] = useState<string>();
  const [pdfBusy, setPdfBusy] = useState(false);
  const review = (s?: Status, label?: string) => {
    setFilter(s);
    setFocus(label);
    open('Review findings');
  };
  const { items, resolved, score } = report(p);
  const count = resolved.length;
  async function downloadPdf() {
    if (!a || dirty || pdfBusy) return;
    setPdfBusy(true);
    try {
      const { downloadReport } = await import('@/lib/pdf');
      await downloadReport(p);
    } catch {
      notify('Could not generate the PDF. Please try again.');
    } finally {
      setPdfBusy(false);
    }
  }
  const link = p.share
    ? `${window.location.origin}/review/${p.share}${p.reviewAccess ? `#reply=${encodeURIComponent(p.reviewAccess.replyToken)}` : ''}`
    : '';
  const approvalOffline = useApproval(p.signoff, setProjects);
  const [revoking, setRevoking] = useState('');
  const [revokeError, setRevokeError] = useState('');
  async function revoke(access: ReviewAccess) {
    setRevoking(access.id);
    setRevokeError('');
    try {
      const res = await fetch(`/api/review?id=${access.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${access.ownerToken}` },
      });
      if (!res.ok && res.status !== 404 && res.status !== 410) throw new Error();
      setProjects((list) =>
        list.map((item) =>
          item.id !== p.id
            ? item
            : {
                ...item,
                ...(item.signoff?.id === access.id && closeSignoff(item)),
                ...(item.share === access.id && {
                  share: undefined,
                  reviewAccess: undefined,
                  sharedQuestions: undefined,
                  client: undefined,
                }),
                priorReviews: item.priorReviews?.filter((r) => r.id !== access.id),
              },
        ),
      );
      notify('Review link revoked');
      if (access.id === p.share && panel === 'Share with client') close();
    } catch {
      setRevokeError('Could not revoke this link. Please retry.');
    } finally {
      setRevoking('');
    }
  }
  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(key) || 'null');
      if (stored?.projects?.length) {
        // Ignore only the untouched starter sample from older workspaces.
        const list = (stored.projects as Project[]).filter(
          (item) =>
            !(
              item.id === 'sample' &&
              item.draft === examples[0].text &&
              item.name === examples[0].title &&
              item.tier === 1 &&
              !item.scope &&
              !item.share &&
              !item.form &&
              !item.googleForm &&
              !item.client &&
              !Object.keys(item.answers).length
            ),
        );
        // The home URL starts a brief without overwriting a saved analysis.
        if (list[0]?.analysis && window.location.hash !== '#workspace') list.unshift(blank(uid()));
        if (list.length)
          setProjects(list.map((item) => migrateProject(item, stored.decisionVersion)));
        setProfile(
          stored.profile === 'Alex Morgan' && !stored.profileSet ? '' : stored.profile || '',
        );
        setTemplates(stored.templates || []);
      }
    } catch {
      // Do not overwrite an unreadable workspace (including its revocation keys).
      setSaved(false);
      return;
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      const savedProjects = projects.length > 1 ? projects.filter(isProject) : projects;
      localStorage.setItem(
        key,
        JSON.stringify({
          decisionVersion: 2,
          projects: savedProjects,
          profile,
          profileSet: true,
          templates,
        }),
      );
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }, [ready, projects, profile, templates]);
  useEffect(() => {
    if (!ready) return;
    const hash = a ? '#workspace' : '';
    if (window.location.hash !== hash) {
      window.history.replaceState(
        window.history.state,
        '',
        location.pathname + location.search + hash,
      );
    }
  }, [ready, a]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => notify(''), 3200);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (!p.share) return;
    let stale = false;
    const sync = async () => {
      try {
        const res = await fetch(`/api/review?id=${p.share}`, {
          cache: 'no-store',
          headers: p.reviewAccess ? { Authorization: `Bearer ${p.reviewAccess.ownerToken}` } : {},
        });
        if (!res.ok) {
          if ([404, 410].includes(res.status) && !stale)
            setProjects((prev) =>
              prev.map((item) =>
                item.share === p.share
                  ? {
                      ...item,
                      share: undefined,
                      reviewAccess: undefined,
                      sharedQuestions: undefined,
                      client: undefined,
                    }
                  : item,
              ),
            );
          return;
        }
        const { reply, questions } = await res.json();
        if (stale) return;
        setProjects((prev) =>
          prev.map((item) =>
            item.share === p.share &&
            (!item.sharedQuestions || JSON.stringify(item.client) !== JSON.stringify(reply))
              ? { ...item, client: reply, sharedQuestions: questions }
              : item,
          ),
        );
      } catch {
        /* Retry on focus. */
      }
    };
    sync();
    window.addEventListener('focus', sync);
    const interval = setInterval(sync, 12000);
    return () => {
      stale = true;
      window.removeEventListener('focus', sync);
      clearInterval(interval);
    };
  }, [p.share, p.reviewAccess]);

  function activate(project: Project) {
    notify('');
    setProjects((list) => [
      project,
      ...list.filter((item) => item.id !== project.id && isProject(item)),
    ]);
    setTab(0);
    close();
    window.scrollTo(0, 0);
    if (!project.analysis) requestAnimationFrame(() => briefInput.current?.focus());
  }
  const [manualCopy, setManualCopy] = useState('');
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const focusResults = useRef(false);
  useEffect(() => {
    if (!analyzing && focusResults.current) {
      focusResults.current = false;
      resultsHeading.current?.focus({ preventScroll: true });
    }
  }, [analyzing, a]);
  const hasEdits = hasManualWork(p);
  const deletionTarget = projects.find((item) => item.id === deleting);
  async function analyze(example?: (typeof examples)[number], keepScope?: boolean) {
    if (busy || linkBusy) return;
    if (!example && a && !dirty) {
      notify('This message is already analyzed. Use Compare scope for follow-ups.');
      return;
    }
    if (!example && dirty && keepScope === undefined) {
      open('Reanalyze brief');
      return;
    }
    const text = example?.text || p.draft.trim();
    if (text.length < 3) {
      notify('Add a little more detail to your brief.');
      return;
    }
    setBusy(true);
    close();
    try {
      const result = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      if (!result.ok) {
        notify(
          result.status === 429
            ? 'Analysis limit reached. Try again in a minute.'
            : 'Could not analyze this brief. Please retry.',
        );
        return;
      }
      const analysis: Analysis = await result.json();
      focusResults.current = true;
      if (example) activate({ ...makeProject(uid(), example.title, analysis), autoName: true });
      else if (dirty) {
        // Keep the previous version intact, including any active link and form.
        const id = uid();
        setProjects((list) => [
          ...newVersion(list[0], analysis, id, !!keepScope),
          ...list.slice(1),
        ]);
        setTab(0);
        window.scrollTo(0, 0);
      } else {
        const changed = a?.text !== text;
        update({
          analysis,
          draft: text,
          ...(changed
            ? {
                answers: {},
                client: undefined,
                share: undefined,
                scope: keepScope ? p.scope : undefined,
                tier: keepScope ? p.tier : 1,
                form: undefined,
                googleForm: undefined,
                ...(p.autoName && { name: projectTitle(analysis) }),
              }
            : {}),
        });
        setTab(0);
        window.scrollTo(0, 0);
      }
      notify(`${analysis.findings.length} findings · ${analysis.engine}`);
    } catch {
      notify('Could not analyze this brief. Please retry.');
    } finally {
      setBusy(false);
    }
  }
  async function share() {
    if (!a || dirty || busy) return;
    if (!saved && !p.share) {
      notify('Free up browser storage before creating a link so the revocation key can be saved.');
      return;
    }
    open('Share with client');
    setFailed(false);
    if (p.share || linkBusy) return;
    setLinkBusy(true);
    try {
      const scope = projectScope(p);
      const questions = alignmentFields(p).map(({ label, choices, question, required }) => ({
        label,
        choices,
        question,
        required,
      }));
      const response = await fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: p.name,
          brand: scope.brand,
          kind: scope.kind,
          scope,
          questions,
        }),
      });
      if (!response.ok) throw new Error();
      const { id, ownerToken, replyToken, expiresAt } = await response.json();
      update({
        share: id,
        sharedQuestions: questions,
        reviewAccess:
          ownerToken && replyToken ? { id, ownerToken, replyToken, expiresAt } : undefined,
      });
    } catch {
      setFailed(true);
    } finally {
      setLinkBusy(false);
    }
  }
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      notify('Copied to clipboard');
      close();
    } catch {
      setManualCopy(text);
      open('Copy manually');
    }
  }
  const start = () => {
    setName('');
    open('New project');
  };
  const rename = () => {
    setName(p.name);
    open('Rename project');
  };
  const title = p.name;
  const titleBreak = title.lastIndexOf(' ');
  const briefInput = useRef<HTMLTextAreaElement>(null);
  const drawer = useRef<HTMLDialogElement>(null);
  const fromTemplate = ({ text }: SavedTemplate) => {
    activate({ ...blank(uid()), draft: text });
  };
  const workspace = () => {
    setTab(0);
    window.scrollTo(0, 0);
    if (!a) briefInput.current?.focus();
  };
  const homeButton = (
    <button
      aria-label="BriefReady home"
      disabled={busy}
      onClick={() => (a ? activate(blank(uid())) : workspace())}
    >
      <Logo />
    </button>
  );
  const menu = (
    <nav className="side-menu" aria-label="Main">
      <div className="menu-brand">
        {homeButton}
        <button className="icon-btn" aria-label="Close menu">
          <X />
        </button>
      </div>
      <button className="btn primary" disabled={busy} onClick={start}>
        <Plus /> New project
      </button>
      <button className="menu-item" aria-current="page" onClick={workspace}>
        <PanelsTopLeft /> Workspace
      </button>
      <button className="menu-item" disabled={busy} onClick={() => open('Projects')}>
        <FolderClosed /> Projects
      </button>
      <button className="menu-item" disabled={busy} onClick={() => open('Templates')}>
        <Layers /> Templates
      </button>
      <button className="menu-item" disabled={busy} onClick={() => file.current?.click()}>
        <Paperclip /> Attach file
      </button>
      <button className="menu-item menu-help" onClick={() => open('Help')}>
        <CircleHelp /> Help
      </button>
      <button
        className="menu-item menu-profile"
        aria-label="Profile"
        onClick={() => {
          setName(profile);
          open('Profile');
        }}
      >
        <Avatar name={profile} />
        <span className="truncate">{profile || 'Profile'}</span>
        <ChevronRight />
      </button>
      <div className="menu-policies">
        <a href="/privacy" target="_blank" rel="noopener noreferrer">
          Privacy Policy
        </a>
        <span aria-hidden="true">·</span>
        <a href="/terms" target="_blank" rel="noopener noreferrer">
          Terms of Service
        </a>
      </div>
    </nav>
  );
  return (
    <div className="workspace">
      {menu}
      <header className="menu-bar shell">
        <div className="mobile-brand">
          <button
            className="icon-btn"
            aria-label="Open menu"
            aria-haspopup="dialog"
            onClick={() => drawer.current?.showModal()}
          >
            <Menu />
          </button>
          {homeButton}
        </div>
        <ProductDemo compact />
      </header>
      <dialog
        ref={drawer}
        aria-label="Menu"
        className="menu-drawer"
        onClickCapture={(event) => {
          if (event.target === event.currentTarget || (event.target as Element).closest('button'))
            event.currentTarget.close();
        }}
      >
        {menu}
      </dialog>
      <main className="shell">
        <div className={docked ? 'desk grid' : 'desk grid brief-entry'}>
          <aside className="flex flex-col">
            <section ref={card} className="card brief" aria-busy={analyzing}>
              <Heading className="brief-label">
                <label htmlFor="brief-message">
                  Client <em>brief</em>
                </label>
              </Heading>
              <p className="brief-purpose" aria-hidden={docked}>
                Spot missing details, confirm requirements and draft client questions.
              </p>
              <div className="source flex flex-col">
                <textarea
                  id="brief-message"
                  ref={briefInput}
                  aria-label="Client brief"
                  aria-describedby={a ? undefined : 'brief-privacy'}
                  placeholder="Paste your client’s WhatsApp message or email here…"
                  maxLength={3000}
                  disabled={busy}
                  value={p.draft}
                  onChange={(e) => update({ draft: e.target.value })}
                />
                <input
                  type="file"
                  hidden
                  ref={file}
                  accept=".txt,.md,text/plain"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    if (!/\.(txt|md)$/i.test(f.name) || f.size > 12000) {
                      notify('Choose a .txt or .md file up to 3,000 characters.');
                      return;
                    }
                    const text = await f.text();
                    if (text.length > 3000) {
                      notify('This file exceeds 3,000 characters.');
                      return;
                    }
                    update({ draft: text });
                  }}
                />
              </div>
              {!a && (
                <p className="privacy-reminder" id="brief-privacy">
                  Remove sensitive details before analysis.{' '}
                  <a href="/privacy#analysis" target="_blank" rel="noreferrer">
                    How we process text
                  </a>
                </p>
              )}
              {!saved && (
                <p className="note mb-2" role="alert">
                  Browser storage unavailable or full. Changes and review keys may be lost on
                  reload.
                </p>
              )}
              <div className="entry-actions">
                <span>{p.draft.length} / 3,000</span>
                <button
                  className="btn primary analyze"
                  onClick={() => analyze()}
                  disabled={analyzing || linkBusy || !p.draft.trim()}
                >
                  {analyzing ? (
                    <>
                      <LoaderCircle className="animate-spin" />
                      Analyzing…
                    </>
                  ) : (
                    <>
                      <Sparkles />
                      Analyze brief
                    </>
                  )}
                </button>
              </div>
            </section>
            {a && settled && (
              <section className="card readiness flex flex-col">
                <div className="flex items-center gap-2">
                  <h2>Brief readiness</h2>
                  <button
                    className="info"
                    aria-label="What is brief readiness?"
                    onClick={() => open('Brief readiness')}
                  >
                    <Info size={16} />
                  </button>
                </div>
                <div className="breakdown flex items-center">
                  <ReadinessScore score={score} />
                  <div className="stats flex-1">
                    {types.map((s) => (
                      <button
                        disabled={!a}
                        onClick={() => review(s)}
                        key={s}
                        className="flex items-center w-full"
                      >
                        <i className={'dot ' + s} />
                        {s}
                        <b className="ml-auto">{items.filter((f) => f.current === s).length}</b>
                        <ChevronRight size={15} />
                      </button>
                    ))}
                  </div>
                </div>
                <button className="link findings-link" disabled={!a} onClick={() => review()}>
                  Review findings <ArrowRight size={16} />
                </button>
              </section>
            )}
          </aside>
          {busy && !a && settled && (
            <div className="analysis-pending" role="status">
              <LoaderCircle className="animate-spin" /> Analyzing your brief…
            </div>
          )}
          {a && settled && (
            <div className="results min-w-0">
              <div className="project-head">
                <div className="flex items-center">
                  <p className="eyebrow">Project workspace</p>
                  <span className="saved">
                    <CloudCheck size={16} />
                    {saved ? 'Saved' : 'Not saved'}
                  </span>
                </div>
                <h1
                  ref={resultsHeading}
                  tabIndex={-1}
                  className={title.length > 29 ? 'long-title' : ''}
                >
                  {titleBreak > 0 && `${title.slice(0, titleBreak)} `}
                  <span className="title-end">
                    {titleBreak > 0 ? <em>{title.slice(titleBreak + 1)}</em> : title}
                    <button className="icon-btn edit" aria-label="Rename project" onClick={rename}>
                      <Pencil />
                    </button>
                  </span>
                </h1>
                <div className="flex gap-3 actions">
                  <button
                    className="btn primary"
                    disabled={!!dirty || busy}
                    onClick={() => copy(clientBrief(p))}
                  >
                    <Copy />
                    Copy brief
                  </button>
                  <button
                    className="btn"
                    disabled={!!dirty || busy}
                    onClick={() => open('Export brief')}
                  >
                    <FileText />
                    Export
                  </button>
                  <button
                    className="btn"
                    disabled={!!dirty || busy}
                    aria-haspopup="dialog"
                    onClick={() => open('Google Form')}
                  >
                    <ClipboardList /> {p.googleForm ? 'Manage Google Form' : 'Create Google Form'}
                  </button>
                  <button
                    className="btn"
                    disabled={!!dirty || busy || pdfBusy}
                    onClick={downloadPdf}
                  >
                    {pdfBusy ? <LoaderCircle className="animate-spin" /> : <Download />}
                    {pdfBusy ? 'Preparing PDF…' : 'Download PDF'}
                  </button>
                </div>
              </div>
              <section className="card work min-w-0">
                <div className="tabs flex">
                  {tabs.map(([label, Icon], i) => (
                    <button
                      key={label}
                      className={i === tab ? 'active' : ''}
                      aria-pressed={i === tab}
                      disabled={!a}
                      onClick={() => setTab(i)}
                    >
                      <Icon />
                      {label}
                      {i === 2 && p.client && <i className="dot Confirmed" />}
                    </button>
                  ))}
                </div>
                {dirty && (
                  <div className="outdated">
                    <RefreshCw size={15} /> Analyze the edited message to refresh the report and
                    enable exports.{hasEdits && ' Your existing work will stay in Projects.'}
                    <button
                      className="link"
                      disabled={busy}
                      onClick={() => update({ draft: a.text })}
                    >
                      Undo message edits
                    </button>
                  </div>
                )}
                {tab === 0 ? (
                  <Report
                    key={p.id + a.text}
                    p={p}
                    disabled={!!dirty || busy}
                    inspect={(label) => review(undefined, label)}
                    exportText={() => open('Export brief')}
                    edit={() => open('Edit brief')}
                    compare={() => open('Compare scope')}
                    signoff={() => {
                      setRevokeError('');
                      open('Client sign-off');
                    }}
                    copy={copy}
                    update={update}
                    questions={() => open('Client questions')}
                  />
                ) : tab === 1 ? (
                  <Simulator
                    evidence={items}
                    visual={p.expectations?.['Visual style'] || p.answers['Visual style']}
                    key={p.id + a.text}
                    scope={projectScope(p)}
                    shared={!!p.share}
                    onSave={
                      dirty || busy || linkBusy
                        ? undefined
                        : (scope) => {
                            update(updateScope(p, scope));
                            notify('Scope updated');
                          }
                    }
                    tier={p.tier}
                    select={(tier) => update({ tier })}
                  />
                ) : tab === 2 ? (
                  <>
                    <Alignment p={p} update={update} share={share} />
                    {(p.share || !!p.priorReviews?.length) && (
                      <div className="pane pt-0">
                        <button
                          className="btn"
                          onClick={() => {
                            setRevokeError('');
                            open('Review links');
                          }}
                        >
                          Manage shared links
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <Premortem p={p} review={() => setTab(2)} />
                )}
              </section>
            </div>
          )}
        </div>
      </main>
      {a && settled && (
        <footer className="shell journal-footer">
          <Logo />
          <button onClick={() => window.scrollTo({ top: 0 })}>
            Back to top <ArrowUp size={16} />
          </button>
        </footer>
      )}
      {panel && (
        <Modal key={panel} title={panel} onClose={close}>
          {panel === 'Compare scope' && a && (
            <CompareScope
              projects={projects}
              copy={copy}
              save={(versions) => {
                setProjects([...versions, ...projects.slice(1)]);
                close();
                window.scrollTo(0, 0);
                notify('Version saved · Review the proposed changes');
              }}
            />
          )}
          {panel === 'Client sign-off' && a && (
            <Signoff
              key={p.signoff?.id || p.id}
              p={p}
              busy={linkBusy || !!revoking}
              setBusy={setLinkBusy}
              update={update}
              copy={copy}
              revoke={revoke}
              error={revokeError}
              offline={approvalOffline}
              saved={saved}
              inspect={(label) => review(undefined, label)}
            />
          )}
          {panel === 'Reanalyze brief' && (
            <>
              <p>
                Analyze this as a new version? Your current brief, edits, checklist and links will
                stay in Projects marked as a previous version.
              </p>
              <p className="note my-4">
                The new version starts with fresh findings, decisions and questions.
                {p.scope && ` You can keep your ${p.scope.brand} scope.`}
              </p>
              <div className="flex flex-wrap gap-2">
                <button className="btn primary" onClick={() => analyze(undefined, false)}>
                  {p.scope ? 'Generate new scope' : 'Analyze new version'}
                </button>
                {p.scope && (
                  <button className="btn" onClick={() => analyze(undefined, true)}>
                    Keep current scope
                  </button>
                )}
              </div>
            </>
          )}
          {panel === 'Projects' && (
            <>
              <button className="btn primary w-full mb-4" onClick={start}>
                <Plus />
                New project
              </button>
              {projects.filter(isProject).map((item) => (
                <div className="project-item flex items-center gap-2" key={item.id}>
                  <button
                    className="flex items-center gap-3 text-left flex-1 min-w-0"
                    onClick={() => activate(item)}
                  >
                    <FolderClosed size={18} />
                    <span className="truncate">
                      {item.name}
                      {(item.previousId || projects.some((v) => v.previousId === item.id)) && (
                        <small className="muted block">
                          {projects.some((v) => v.previousId === item.id)
                            ? 'Previous version'
                            : 'Version'}{' '}
                          · {item.id.slice(0, 6)}
                        </small>
                      )}
                    </span>
                    {item.id === p.id && <Check size={16} />}
                  </button>
                  <button
                    className="icon-btn"
                    aria-label={`Delete ${item.name}`}
                    disabled={linkBusy || !!revoking}
                    onClick={() => {
                      setDeleting(item.id);
                      open('Delete project');
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
              <p className="muted text-sm mt-4">
                Projects are saved in this browser on this device.
              </p>
            </>
          )}
          {panel === 'Review links' && (
            <ReviewLinks
              project={p}
              revoke={revoke}
              revoking={revoking}
              error={revokeError}
              detach={() => {
                update(detachReview(p));
                close();
                notify('Review disconnected');
              }}
            />
          )}
          {panel === 'Delete project' && deletionTarget && (
            <>
              <p>
                Delete {deletionTarget.name} from this browser? This does not delete Google Forms or
                shared reviews.
              </p>
              {(deletionTarget.signoff || !!deletionTarget.receipts?.length) && (
                <div className="note mt-4">
                  You’ll lose local approval receipts and any sign-off revocation key. Save receipts
                  and revoke active links first.
                  <button
                    className="link mt-2"
                    onClick={() => {
                      activate(deletionTarget);
                      setRevokeError('');
                      open('Client sign-off');
                    }}
                  >
                    Manage sign-off
                  </button>
                </div>
              )}
              {(deletionTarget.share || !!deletionTarget.priorReviews?.length) && (
                <div className="note mt-4">
                  <p>
                    You’ll lose the keys needed to revoke this project’s links. Revoke them before
                    deleting the project.
                  </p>
                  <button
                    className="link mt-2"
                    onClick={() => {
                      activate(deletionTarget);
                      setTab(2);
                      setRevokeError('');
                      open('Review links');
                    }}
                  >
                    Manage shared links
                  </button>
                </div>
              )}
              <button
                className="btn mt-5 w-full"
                onClick={() => {
                  setProjects((list) =>
                    list.length > 1 ? list.filter((i) => i.id !== deleting) : [blank(uid())],
                  );
                  setTab(0);
                  open('Projects');
                }}
              >
                Delete project
              </button>
            </>
          )}
          {(panel === 'New project' || panel === 'Rename project' || panel === 'Profile') && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!name.trim() && panel === 'Rename project') return;
                if (panel === 'New project')
                  activate(name.trim() ? makeProject(uid(), name.trim(), null) : blank(uid()));
                else if (panel === 'Profile') setProfile(name.trim());
                else update({ name: name.trim(), autoName: false });
                close();
              }}
            >
              {panel === 'Profile' && (
                <div className="flex gap-3 items-center mb-5">
                  <Avatar name={name} />
                  <span>{name.trim() || 'Your profile'} · Local workspace</span>
                </div>
              )}
              <label className="font-medium">
                {panel === 'Profile' ? 'Display name' : 'Project name'}
                <input
                  className="input mt-2"
                  value={name}
                  maxLength={70}
                  autoFocus
                  placeholder={panel === 'Profile' ? 'Your name' : 'e.g. Studio website'}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              {panel === 'New project' && (
                <p className="muted text-sm mt-2">
                  Leave blank to name the project from your brief.
                </p>
              )}
              <button
                disabled={!name.trim() && panel === 'Rename project'}
                className="btn primary w-full mt-5"
              >
                {panel === 'New project' ? 'Create project' : 'Save changes'}
              </button>
            </form>
          )}
          {panel === 'Profile' && !busy && !linkBusy && !revoking && (
            <WorkspaceBackup
              projects={projects}
              profile={profile}
              templates={templates}
              restore={(data) => {
                // Check quota before replacing the in-memory workspace and its link keys.
                localStorage.setItem(
                  key,
                  JSON.stringify({ ...data, decisionVersion: 2, profileSet: true }),
                );
                setProjects(data.projects);
                setProfile(data.profile);
                setTemplates(data.templates);
                setReady(true);
                setTab(0);
                close();
                notify('Workspace restored');
                window.scrollTo(0, 0);
              }}
            />
          )}
          {panel === 'Templates' && (
            <Templates
              templates={templates}
              save={setTemplates}
              draft={p.draft}
              busy={busy}
              onSelect={fromTemplate}
              example={analyze}
            />
          )}
          {panel === 'Brief readiness' && (
            <p className="muted">
              {count} of {items.length} decisions have clear source evidence or a confirmed answer.
              Private notes, expectations and delivery progress don’t increase readiness. Even a
              full score isn’t client approval.
            </p>
          )}
          {panel === 'Review findings' && a && (
            <Findings p={p} update={update} filter={filter} initialFocus={focus} />
          )}
          {(panel === 'Google Form' || panel === 'Client questions') && a && (
            <FollowUp p={p} update={update} />
          )}
          {panel === 'Edit brief' && a && (
            <BriefEditor
              p={p}
              save={(patch) => {
                update(patch);
                close();
                notify('Brief updated');
              }}
            />
          )}
          {panel === 'Copy manually' && (
            <textarea
              className="input"
              rows={12}
              aria-label="Copy manually"
              value={manualCopy}
              readOnly
              autoFocus
              onFocus={(e) => e.currentTarget.select()}
            />
          )}
          {panel === 'Export brief' && a && <ExportBrief p={p} copy={copy} />}
          {panel === 'Share with client' && (
            <>
              <p className="muted mb-4">
                Anyone with the link can explore your packages, preview content, estimates and
                questions, and submit or edit answers. Your original brief and private selections
                are not shared.
              </p>
              {linkBusy ? (
                <LoaderCircle className="animate-spin" />
              ) : failed ? (
                <button className="link" onClick={share}>
                  Retry creating link
                </button>
              ) : (
                <>
                  <input
                    className="input mb-4"
                    readOnly
                    value={link}
                    aria-label="Client review URL"
                    onFocus={(e) => e.currentTarget.select()}
                  />
                  <div className="flex gap-2 flex-wrap">
                    <button className="btn primary" onClick={() => copy(link)}>
                      <Copy />
                      Copy link
                    </button>
                    <a className="btn" href={link} target="_blank" rel="noreferrer">
                      <ExternalLink />
                      Client view
                    </a>
                  </div>
                </>
              )}
              <p className="note mt-5">
                Responses appear under Alignment.{' '}
                {p.reviewAccess &&
                  `This link expires ${new Date(p.reviewAccess.expiresAt).toLocaleDateString()}. `}
                Use Manage shared links before deleting your project or clearing browser data.
              </p>
            </>
          )}
          {panel === 'Help' && (
            <div className="help-text">
              <h3>
                <FileText />
                Analyze a request
              </h3>
              <p>
                Paste a message or attach a .txt or .md file. Review findings to see exact source
                quotes and missing decisions. Use Edit brief to correct findings or add agreed
                details. Tick off work separately in the deliverables checklist.
              </p>
              <h3>
                <Copy />
                Copy a brief or questions
              </h3>
              <p>
                Copy brief leaves out the full conversation, proposals and private notes. Export
                lets you edit a Markdown copy or select the internal report. Edit questions to
                prioritize and copy a follow-up for WhatsApp or email without Google.
              </p>
              <h3>
                <ClipboardList />
                Create a Google Form
              </h3>
              <p>
                Choose Create Google Form, edit the suggested questions and select Preview Google
                Form. Confirm to create it with Google sign-in or run the approved script in Google
                Apps Script. No links are sent automatically. For directly created forms, import
                responses into private notes and confirm agreed decisions separately.
              </p>
              <h3>
                <Download />
                Download a summary
              </h3>
              <p>
                Download PDF saves the readiness score, evidence, unresolved decisions and
                follow-ups without the full chat or example estimates.
              </p>
              <h3>
                <Layers />
                Compare scopes
              </h3>
              <p>
                Manage the three packages under Edit scope. Set estimates, change features and
                choose demo interactions. Customize the layout and content under Preview. These
                demos are illustrative, not binding quotes.
              </p>
              <h3>
                <UsersRound />
                Check expectations
              </h3>
              <p>
                Save private expectations under Alignment. Share a snapshot to collect independent
                client answers. Accept agreed answers and check Pre-mortem for remaining risks.
                Links expire after 30 days. Use Manage shared links to revoke them.
              </p>
              <h3>
                <Layers />
                Compare scope and approve
              </h3>
              <p>
                Check a client follow-up or compare saved versions in the report. A new follow-up
                version leaves changed requirements open. Once all decisions are settled, use Client
                sign-off for a fixed copy. Anyone with the link can approve once. Open the project
                before expiry to save a receipt.
              </p>
              <h3>
                <CloudCheck />
                Move to another device
              </h3>
              <p>
                Use Profile for private JSON backups or manual Google Drive push and pull. Restoring
                replaces the workspace, not just this project.
              </p>
              <p className="note">
                {aiEnabled === undefined
                  ? 'The analysis server may use OpenAI for supplemental extraction.'
                  : aiEnabled
                    ? 'Analysis uses local NLP and sends the brief to OpenAI for supplemental extraction.'
                    : 'The analysis server processes briefs without an external AI provider.'}{' '}
                Only explicitly shared reviews and sign-off snapshots persist on the server.
              </p>
            </div>
          )}
        </Modal>
      )}
      {toast && !analyzing && (
        <div className="toast" role="status">
          {toast}
          <button aria-label="Dismiss" onClick={() => notify('')}>
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
