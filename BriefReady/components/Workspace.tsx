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
  FileDown,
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
import FollowUp from './FollowUp';
import { report, updateScope } from '@/lib/report';
import {
  Analysis,
  examples,
  exportBrief,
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
    ? `${typeof window === 'undefined' ? '' : window.location.origin}/review/${p.share}`
    : '';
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
        if (list.length) setProjects(list);
        setProfile(stored.profile === 'Alex Morgan' && !stored.profileSet ? '' : stored.profile || '');
        setTemplates(stored.templates || []);
      }
    } catch {
      setSaved(false);
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      const savedProjects = projects.length > 1 ? projects.filter(isProject) : projects;
      localStorage.setItem(
        key,
        JSON.stringify({ projects: savedProjects, profile, profileSet: true, templates }),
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
      window.history.replaceState(window.history.state, '', location.pathname + location.search + hash);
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
        const res = await fetch(`/api/review?id=${p.share}`, { cache: 'no-store' });
        if (!res.ok) {
          if (res.status === 404 && !stale)
            setProjects((prev) =>
              prev.map((item) => (item.share === p.share ? { ...item, share: undefined } : item)),
            );
          return;
        }
        const { reply } = await res.json();
        if (stale || !reply) return;
        setProjects((prev) =>
          prev.map((item) =>
            item.share === p.share && JSON.stringify(item.client) !== JSON.stringify(reply)
              ? { ...item, client: reply }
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
  }, [p.share]);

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
  async function analyze(example?: (typeof examples)[number], keepScope?: boolean) {
    if (busy || linkBusy) return;
    if (!example && dirty && p.scope && keepScope === undefined) {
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
      if (!result.ok) throw new Error();
      const analysis: Analysis = await result.json();
      if (example) activate({ ...makeProject(uid(), example.title, analysis), autoName: true });
      else {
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
    if (!a || dirty) return;
    open('Share with client');
    setFailed(false);
    if (p.share || linkBusy) return;
    setLinkBusy(true);
    try {
      const scope = projectScope(p);
      const response = await fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: p.name,
          brand: scope.brand,
          kind: scope.kind,
          scope,
          questions: items
            .filter((f) => f.status !== 'Confirmed')
            .map(({ label, choices, question }) => ({ label, choices, question })),
        }),
      });
      if (!response.ok) throw new Error();
      const { id } = await response.json();
      update({ share: id });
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
      notify('Select the text to copy it manually.');
    }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([exportBrief(p)], { type: 'text/markdown' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${p.name.replace(/[^a-zA-Z0-9 -]/g, '')}-brief.md`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    close();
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
                Spot missing requirements and turn follow-up questions into a Google Form.
              </p>
              <div className="source flex flex-col">
                <textarea
                  id="brief-message"
                  ref={briefInput}
                  aria-label="Client brief"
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
              <div className="entry-actions">
                <span>{p.draft.length} / 3,000</span>
                <button
                  className="btn primary analyze"
                  onClick={() => analyze()}
                  disabled={analyzing || !p.draft.trim()}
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
                <h1 className={title.length > 29 ? 'long-title' : ''}>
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
                    aria-haspopup="dialog"
                    onClick={() => open('Google Form')}
                  >
                    <ClipboardList /> {p.googleForm ? 'Manage Google Form' : 'Create Google Form'}
                  </button>
                  <button className="btn" disabled={!!dirty || busy || pdfBusy} onClick={downloadPdf}>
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
                    <RefreshCw size={15} /> Analyze the edited brief to refresh the report and enable
                    Google Form and PDF actions. This replaces your draft questions and linked feedback.
                  </div>
                )}
                {tab === 0 ? (
                  <Report
                    key={p.id + a.text}
                    p={p}
                    disabled={!!dirty || busy}
                    inspect={(label) => review(undefined, label)}
                    exportText={() => open('Export brief')}
                    questions={() => open('Google Form')}
                  />
                ) : tab === 1 ? (
                  <Simulator
                    visual={p.answers['Visual style']}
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
                  <Alignment p={p} update={update} share={share} />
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
        <Modal title={panel} onClose={close}>
          {panel === 'Reanalyze brief' && p.scope && (
            <>
              <p>
                Keep the packages, estimates and preview for <strong>{p.scope.brand}</strong>, or
                generate a fresh scope from the edited brief?
              </p>
              <p className="note my-4">
                Both options reset answers, form drafts and linked feedback. Previous links remain
                accessible.
              </p>
              <div className="flex flex-wrap gap-2">
                <button className="btn primary" onClick={() => analyze(undefined, false)}>
                  Generate new scope
                </button>
                <button className="btn" onClick={() => analyze(undefined, true)}>
                  Keep current scope
                </button>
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
                    <span className="truncate">{item.name}</span>
                    {item.id === p.id && <Check size={16} />}
                  </button>
                  <button
                    className="icon-btn"
                    aria-label={`Delete ${item.name}`}
                    onClick={() => {
                      setDeleting(item.id);
                      open('Delete project');
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
              <p className="muted text-sm mt-4">Projects are saved in this browser on this device.</p>
            </>
          )}
          {panel === 'Delete project' && (
            <>
              <p>
                Delete {projects.find((item) => item.id === deleting)?.name} from this browser? Existing
                client links will not be deleted.
              </p>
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
                <p className="muted text-sm mt-2">Leave blank to name the project from your brief.</p>
              )}
              <button
                disabled={!name.trim() && panel === 'Rename project'}
                className="btn primary w-full mt-5"
              >
                {panel === 'New project' ? 'Create project' : 'Save changes'}
              </button>
            </form>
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
              {count} of {items.length} decisions are backed by a quote or a review answer. Readiness is
              the percentage of resolved decisions. Review findings to verify each source and add
              answers. A full score is not client approval.
            </p>
          )}
          {panel === 'Review findings' && a && (
            <Findings p={p} update={update} filter={filter} initialFocus={focus} />
          )}
          {panel === 'Google Form' && a && <FollowUp p={p} update={update} />}
          {panel === 'Export brief' && a && (
            <>
              <textarea
                aria-label="Export preview"
                className="input text-sm"
                rows={12}
                readOnly
                value={exportBrief(p)}
              />
              <div className="flex gap-3 mt-4 flex-wrap">
                <button className="btn" onClick={() => copy(exportBrief(p))}>
                  <Copy />
                  Copy brief
                </button>
                <button className="btn primary" onClick={download}>
                  <FileDown />
                  Download .md
                </button>
              </div>
            </>
          )}
          {panel === 'Share with client' && (
            <>
              <p className="muted mb-4">
                Anyone with the link can explore your packages, preview content, estimates and questions,
                and submit or edit answers. Your original brief and private selections are not shared.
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
                Responses appear under Alignment. Deleting a project from this browser does not delete
                its shared review.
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
                Paste a message or attach a .txt or .md file. Review findings to see exact source quotes
                and missing decisions.
              </p>
              <h3>
                <ClipboardList />
                Create a Google Form
              </h3>
              <p>
                Choose Create Google Form, edit the suggested questions and select Preview Google Form.
                Confirm to create it with Google sign-in or run the approved script in Google Apps
                Script. No links are sent automatically. Responses live in Google Forms.
              </p>
              <h3>
                <Download />
                Download a summary
              </h3>
              <p>
                Download PDF saves the readiness score, evidence, unresolved decisions and follow-ups
                without the full chat or example estimates.
              </p>
              <h3>
                <Layers />
                Compare scopes
              </h3>
              <p>
                Manage the three packages under Edit scope. Set estimates, change features and choose
                demo interactions. Customize the layout and content under Preview. These demos are
                illustrative, not binding quotes.
              </p>
              <h3>
                <UsersRound />
                Check expectations
              </h3>
              <p>
                Set your answers under Alignment. Share the review link to collect the client’s
                independent choices. Compare the responses and review potential risks in Pre-mortem.
              </p>
              <p className="note">
                {aiEnabled === undefined
                  ? 'The analysis server may use OpenAI for supplemental extraction.'
                  : aiEnabled
                    ? 'Analysis uses local NLP and sends the brief to OpenAI for supplemental extraction.'
                    : 'The analysis server processes briefs without an external AI provider.'}{' '}
                Only explicitly shared reviews persist on the server.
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
