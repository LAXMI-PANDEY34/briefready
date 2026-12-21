import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  ClipboardList,
  FilePenLine,
  FolderClosed,
  Hourglass,
  Layers,
  ListChecks,
  MessageCircleMore,
  Pencil,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { dashboardData, groups, type Destination, type Group } from '@/lib/dashboard';
import { themes, type Project } from '@/lib/model';
import ProductDemo from './ProductDemo';

const icons = [FolderClosed, ClipboardList, Hourglass, CircleCheck];
const actions = {
  alignment: MessageCircleMore,
  brief: FilePenLine,
  questions: ListChecks,
  scope: Layers,
  report: ClipboardList,
};

type Props = {
  projects: Project[];
  profile: string;
  starter: boolean;
  go: (project: Project, destination: Destination) => void;
  write: () => void;
  manage: () => void;
  templates: () => void;
};

function Today() {
  const [date, setDate] = useState('');
  useEffect(() => {
    const formatter = new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
    const refresh = () => setDate(formatter.format(new Date()));
    refresh();
    const interval = setInterval(refresh, 60000);
    return () => clearInterval(interval);
  }, []);
  return (
    <p className="dash-date">
      <CalendarDays size={15} /> {date || 'Project overview'}
    </p>
  );
}

export default function Dashboard({ projects, profile, starter, go, write, manage, templates }: Props) {
  const { entries, counts, queue } = useMemo(() => dashboardData(projects), [projects]);
  const [filter, setFilter] = useState<Group>(groups[0]);
  const [query, setQuery] = useState('');
  const [order, setOrder] = useState('Recent');
  const [more, setMore] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const first = profile.trim().split(/\s+/)[0];
  const resume = entries[0]?.project;
  const filtered = entries.filter(
    ({ group, project }) =>
      (filter === groups[0] || filter === group) &&
      [project.name, project.scope?.brand, project.analysis?.brand].some((value) =>
        value?.toLowerCase().includes(query.trim().toLowerCase()),
      ),
  );
  if (order === 'Name') filtered.sort((a, b) => a.project.name.localeCompare(b.project.name));
  if (order === 'Readiness') filtered.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  const select = (group: Group) => {
    setFilter(group === filter ? groups[0] : group);
    setQuery('');
    setMore(false);
  };
  const description = starter
    ? 'Turn a client message into a clear project scope.'
    : queue.length
      ? `${queue.length} ${queue.length === 1 ? 'project needs' : 'projects need'} your input${counts[2] ? ` and ${counts[2]} ${counts[2] === 1 ? 'is' : 'are'} waiting for a client reply` : ''}.`
      : counts[2]
        ? `You're waiting for ${counts[2]} client ${counts[2] === 1 ? 'reply' : 'replies'}.`
        : 'All your briefs are ready for review.';
  return (
    <div className="shell dashboard">
      <section className="dash-landscape">
        <Today />
        <h1>
          {first && first.length <= 14 ? (
            <>
              Hello, <em>{first}.</em>
            </>
          ) : (
            <>
              Your <em>dashboard</em>
            </>
          )}
        </h1>
        <p className="dash-summary">{description}</p>
        <div className="dash-buttons">
          <button className="btn" onClick={() => (starter || !resume ? write() : go(resume, 'report'))}>
            {starter ? (
              <>
                <Pencil /> Write a brief
              </>
            ) : (
              <>
                Resume project <ArrowRight />
              </>
            )}
          </button>
          <ProductDemo compact />
        </div>
      </section>
      <div className="card dash-metrics" role="group" aria-label="Project overview">
        {groups.map((group, i) => {
          const Icon = icons[i];
          const content = (
            <>
              <span className="dash-symbol">
                <Icon />
              </span>
              <span className="dash-figure">
                <strong>{counts[i]}</strong>
                {group}
              </span>
            </>
          );
          return starter ? (
            <div className="dash-stat" key={group}>
              {content}
            </div>
          ) : (
            <button
              key={group}
              className="dash-stat"
              aria-pressed={group === filter}
              onClick={() => select(group)}
            >
              {content}
              <ChevronRight size={15} className="stat-chevron" />
            </button>
          );
        })}
      </div>
      {!starter && (
        <div className="dash-columns">
          <section className="card dash-projects">
            <div className="dash-heading">
              <h2>{filter === groups[0] ? 'Your projects' : filter}</h2>
              <button className="link" onClick={manage}>
                <SlidersHorizontal size={15} /> Manage
              </button>
            </div>
            <div className="dash-controls">
              <label className="dash-search">
                <Search size={17} />
                <input
                  type="search"
                  aria-label="Search projects"
                  placeholder="Search projects"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setMore(false);
                  }}
                />
              </label>
              <label className="dash-sort">
                <select
                  aria-label="Sort projects"
                  value={order}
                  onChange={(e) => setOrder(e.target.value)}
                >
                  <option value="Recent">Recent</option>
                  <option value="Name">Name A–Z</option>
                  <option value="Readiness">Readiness</option>
                </select>
                <ChevronDown size={14} />
              </label>
            </div>
            {filter !== groups[0] && (
              <button className="dash-clear" onClick={() => select(groups[0])}>
                Show all projects <X size={14} />
              </button>
            )}
            {filtered.length > 0 ? (
              <>
                <div className="dash-row dash-labels" aria-hidden="true">
                  <span>Project</span>
                  <span>Status</span>
                  <span>Readiness</span>
                </div>
                {filtered.slice(0, more ? undefined : 5).map(({ project, score, status, group }) => {
                  const kind = project.scope?.kind ?? project.analysis?.kind;
                  const image = kind && themes[kind].image;
                  return (
                    <button
                      key={project.id}
                      className="dash-row dash-project"
                      onClick={() => go(project, 'report')}
                    >
                      <span className="dash-name">
                        {image ? (
                          <img src={`/${image}.webp`} alt="" />
                        ) : (
                          <span className="draft-icon">
                            <FilePenLine size={20} />
                          </span>
                        )}
                        <span className="truncate">{project.name}</span>
                      </span>
                      <span className={`dash-status state-${groups.indexOf(group)}`}>{status}</span>
                      <span className="dash-progress">
                        {score === null ? (
                          '—'
                        ) : (
                          <>
                            <span>
                              <i style={{ width: `${score}%` }} />
                            </span>
                            {score}%
                          </>
                        )}
                      </span>
                      <ArrowUpRight size={17} />
                    </button>
                  );
                })}
                {filtered.length > 5 && (
                  <button className="link mt-4" onClick={() => setMore(!more)}>
                    {more ? 'Show fewer' : `Show all ${filtered.length} projects`}
                    <ChevronDown size={16} />
                  </button>
                )}
              </>
            ) : (
              <div className="dash-no-results">
                <p>No projects match this view.</p>
                <button className="link mt-2" onClick={() => select(groups[0])}>
                  Clear filters <X size={14} />
                </button>
              </div>
            )}
          </section>
          <section className="card dash-next">
            <div className="dash-heading">
              <h2>Next steps</h2>
              <img alt="" src="/sprig.svg" width="69" />
            </div>
            {queue.length === 0 && (
              <p className="dash-success">
                <CheckCheck size={18} /> No open tasks right now.
              </p>
            )}
            {(queue.length ? queue : entries)
              .slice(0, expanded ? undefined : 3)
              .map(({ project, action, destination }) => {
                const Icon = actions[destination];
                return (
                  <button
                    key={project.id}
                    className="dash-task"
                    onClick={() => go(project, destination)}
                  >
                    <span className="dash-task-icon">
                      <Icon size={18} />
                    </span>
                    <span>
                      <strong>{action}</strong>
                      <span className="truncate">{project.name}</span>
                    </span>
                    <ChevronRight size={16} />
                  </button>
                );
              })}
            {(queue.length || entries.length) > 3 && (
              <button className="link mt-3" onClick={() => setExpanded(!expanded)}>
                {expanded ? 'Show fewer' : 'View all steps'}
                <ChevronDown size={16} />
              </button>
            )}
            <button className="dash-template link" onClick={templates}>
              <Layers size={17} /> Start from a template <ArrowRight size={16} />
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
