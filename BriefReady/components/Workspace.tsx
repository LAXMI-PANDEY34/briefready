'use client';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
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
  ArrowUpRight,
  LoaderCircle,
  MessageSquareText,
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
import { report } from '@/lib/report';
import { Analysis, examples, exportBrief, Project, Status } from '@/lib/model';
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

export default function Workspace({ initial }: { initial: Analysis }) {
  const [aiEnabled, setAiEnabled] = useState<boolean>();
  useEffect(() => {
    // Ask the analysis service, not the frontend build, which provider is enabled.
    const controller = new AbortController();
    fetch('/api/health', { cache: 'no-store', signal: controller.signal })
      .then((res) => res.ok ? res.json() : null)
      .then((info) => {
        if (typeof info?.aiEnabled === 'boolean') setAiEnabled(info.aiEnabled);
      })
      .catch(() => { /* The workspace still loads while the API is waking up. */ });
    return () => controller.abort();
  }, []);
  const [projects, setProjects] = useState<Project[]>([makeProject('sample', examples[0].title, initial)]);
  const [ready, setReady] = useState(false),
    [saved, setSaved] = useState(true),
    [busy, setBusy] = useState(false);
  const [tab, setTab] = useState(0),
    [panel, open] = useState<Panel | null>(null),
    [filter, setFilter] = useState<Status>();
  const [name, setName] = useState(''),
    [deleting, setDeleting] = useState(''),
    [profile, setProfile] = useState('Alex Morgan');
  const [toast, notify] = useState(''),
    [linkBusy, setLinkBusy] = useState(false),
    [failed, setFailed] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const p = projects[0],
    a = p.analysis,
    dirty = a && a.text !== p.draft.trim();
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
        setProjects(stored.projects);
        setProfile(stored.profile || 'Alex Morgan');
      }
    } catch {
      setSaved(false);
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(key, JSON.stringify({ projects, profile }));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }, [ready, projects, profile]);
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
    setProjects((list) => [project, ...list.filter((item) => item.id !== project.id)]);
    setTab(0);
    close();
  }
  async function analyze(example?: (typeof examples)[number]) {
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
      if (example) activate(makeProject(uid(), example.title, analysis));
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
                tier: 1,
                form: undefined,
                googleForm: undefined,
              }
            : {}),
          ...(p.name === examples[0].title && changed
            ? {
                name:
                  (analysis.findings.find((f) => f.label === 'Business name' && f.status === 'Confirmed')
                    ?.quote || 'New') + ' Project',
              }
            : {}),
        });
        setTab(0);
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
      const response = await fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: p.name,
          brand: a.brand,
          kind: a.kind,
          questions: a.findings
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
  const titleBreak = p.name.lastIndexOf(' ');
  return (
    <>
      <header className="top">
        <div className="shell flex items-center h-full">
          <button
            aria-label="BriefReady workspace"
            onClick={() => {
              setTab(0);
              window.scrollTo(0, 0);
            }}
          >
            <Logo />
          </button>
          <nav className="flex items-center h-full" aria-label="Main">
            <button className="active" aria-current="page" onClick={() => setTab(0)}>
              Workspace
            </button>
            <button onClick={() => open('Projects')}>Projects</button>
            <button onClick={() => open('Templates')}>Templates</button>
            <button onClick={() => open('Help')}>Help</button>
          </nav>
          <div className="ml-auto flex items-center utilities">
            <button className="btn primary new-project" onClick={start}>
              New project <Plus />
            </button>
            <button
              aria-label="Profile"
              className="flex items-center gap-2"
              onClick={() => {
                setName(profile);
                open('Profile');
              }}
            >
              <img className="avatar" src="/avatar.jpg" alt="" />
              <ChevronDown size={16} />
            </button>
          </div>
        </div>
      </header>
      <main>
        <div className="project-hero shell">
          <div className="project-head">
            <div className="flex items-center">
              <p className="eyebrow">Project workspace</p>
              <span className="saved">
                <CloudCheck size={16} />
                {saved ? 'Saved' : 'Not saved'}
              </span>
            </div>
            <h1 className={p.name.length > 29 ? 'long-title' : ''}>
              {titleBreak > 0 && `${p.name.slice(0, titleBreak)} `}
              <span className="title-end">
                {titleBreak > 0 ? <em>{p.name.slice(titleBreak + 1)}</em> : p.name}
                <button className="icon-btn edit" aria-label="Rename project" onClick={rename}>
                  <Pencil />
                </button>
              </span>
            </h1>
            <div className="flex gap-3 actions">
              <button
                className="btn primary"
                disabled={!a || !!dirty || busy}
                aria-haspopup="dialog"
                onClick={() => open('Google Form')}
              >
                <ClipboardList /> {p.googleForm ? 'Manage Google Form' : 'Create Google Form'}
              </button>
              <button className="btn" disabled={!a || !!dirty || busy || pdfBusy} onClick={downloadPdf}>
                {pdfBusy ? <LoaderCircle className="animate-spin" /> : <Download />}
                {pdfBusy ? 'Preparing PDF…' : 'Download PDF'}
              </button>
            </div>
          </div>
          <ProductDemo />
        </div>
        <div className="desk shell grid">
          <aside className="flex flex-col">
            <section className="card brief">
              <div className="flex justify-between items-center gap-2">
                <h2>
                  <MessageSquareText aria-hidden="true" />
                  Client brief
                </h2>
                <button
                  className="example flex items-center gap-1.5"
                  disabled={busy}
                  onClick={() => open('Templates')}
                >
                  Examples
                  <ChevronDown size={14} />
                </button>
              </div>
              <p className="message-hint">Paste your client’s WhatsApp message or email.</p>
              <div className="source flex flex-col">
                <textarea
                  aria-label="Client brief"
                  placeholder="Paste the original message here…"
                  maxLength={3000}
                  disabled={busy}
                  value={p.draft}
                  onChange={(e) => update({ draft: e.target.value })}
                />
                <div className="flex items-center justify-between">
                  <button
                    className="attach flex items-center gap-1.5"
                    disabled={busy}
                    onClick={() => file.current?.click()}
                  >
                    <Paperclip size={15} />
                    Attach
                  </button>
                  <span>{p.draft.length} / 3,000</span>
                </div>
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
              <button
                className="btn primary analyze w-full"
                onClick={() => analyze()}
                disabled={busy || !p.draft.trim()}
              >
                {busy ? (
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
            </section>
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
                <div className="score-ring">
                  <svg viewBox="0 0 112 112">
                    <circle cx="56" cy="56" r="50" />
                    <circle cx="56" cy="56" r="50" strokeDasharray={`${score * 3.14159} 315`} />
                  </svg>
                  <strong>{score}%</strong>
                </div>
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
          </aside>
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
                <RefreshCw size={15} /> Analyze the edited brief to refresh the report and enable Google
                Form and PDF actions. This replaces your draft questions and linked feedback.
              </div>
            )}
            {!a ? (
              <div className="empty flex flex-col items-center justify-center text-center">
                <img src="/sprig.svg" alt="" width="96" height="36" />
                <h2>Start with a client brief</h2>
                <p>
                  Analyze a WhatsApp message or email to review requirements, create a Google Form or
                  download a PDF.
                </p>
                <button className="link" onClick={() => open('Templates')}>
                  Try an example <ArrowRight size={16} />
                </button>
              </div>
            ) : tab === 0 ? (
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
                brand={a.brand}
                kind={a.kind}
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
      </main>
      <footer className="shell journal-footer">
        <Logo />
        <button onClick={() => window.scrollTo({ top: 0 })}>
          Back to top <ArrowUp size={16} />
        </button>
      </footer>
      {panel && (
        <Modal title={panel} onClose={close}>
          {panel === 'Projects' && (
            <>
              <button className="btn primary w-full mb-4" onClick={start}>
                <Plus />
                New project
              </button>
              {projects.map((item) => (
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
                    list.length > 1
                      ? list.filter((i) => i.id !== deleting)
                      : [makeProject(uid(), 'Untitled project', null)],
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
                if (!name.trim()) return;
                if (panel === 'New project') activate(makeProject(uid(), name.trim(), null));
                else if (panel === 'Profile') setProfile(name.trim());
                else update({ name: name.trim() });
                close();
              }}
            >
              {panel === 'Profile' && (
                <div className="flex gap-3 items-center mb-5">
                  <img className="avatar" alt="" src="/avatar.jpg" />
                  <span>{profile} · Local workspace</span>
                </div>
              )}
              <label className="font-medium">
                {panel === 'Profile' ? 'Display name' : 'Project name'}
                <input
                  className="input mt-2"
                  value={name}
                  maxLength={70}
                  autoFocus
                  placeholder="e.g. Studio website"
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <button disabled={!name.trim()} className="btn primary w-full mt-5">
                {panel === 'New project' ? 'Create project' : 'Save changes'}
              </button>
            </form>
          )}
          {panel === 'Templates' && (
            <>
              <p className="muted mb-4">Choose a sample brief to open as a new project.</p>
              <div className="template-gallery">
                {examples.map((t) => (
                  <button disabled={busy} className="template" onClick={() => analyze(t)} key={t.name}>
                    <img src={`/${t.image}.webp`} alt="" />
                    <span>
                      {t.name} <ArrowUpRight size={18} />
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
          {panel === 'Brief readiness' && (
            <p className="muted">
              {count} of {items.length} decisions are backed by a quote or a review answer. Readiness is the
              percentage of resolved decisions. Review findings to verify each source and add answers. A
              full score is not client approval.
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
                Anyone with the link can explore all three concepts, see indicative estimates, and submit or
                edit answers. Your original brief and private selections are not shared.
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
                Responses appear under Alignment. Deleting a project from this browser does not delete its
                shared review.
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
                Paste a message or attach a .txt or .md file. Review findings to see exact source quotes and
                missing decisions.
              </p>
              <h3>
                <ClipboardList />
                Create a Google Form
              </h3>
              <p>
                Choose Create Google Form, edit the suggested questions and select Preview Google Form.
                Confirm to create it with Google sign-in or run the approved script in Google Apps Script.
                No links are sent automatically. Responses live in Google Forms.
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
                Switch between three suggested packages. Try the menu, add items and test the flow in the
                preview. These are illustrative templates, not live stores or binding quotes.
              </p>
              <h3>
                <UsersRound />
                Check expectations
              </h3>
              <p>
                Set your answers under Alignment. Share the review link to collect the client’s independent
                choices. Compare the responses and review potential risks in Pre-mortem.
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
      {toast && (
        <div className="toast" role="status">
          {toast}
          <button aria-label="Dismiss" onClick={() => notify('')}>
            <X size={16} />
          </button>
        </div>
      )}
    </>
  );
}
