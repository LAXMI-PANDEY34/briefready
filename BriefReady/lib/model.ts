import {
  budgetBelow,
  choicesFor,
  currencyOf,
  duration,
  estimate,
  money,
  windowDays,
  type Scope,
} from './scope';

export const examples = [
  {
    name: 'Bakery Website',
    title: 'Crumb & Co. Website',
    image: 'bakery',
    text: 'Hey! I need a website for my bakery, Crumb & Co. I’d love for customers to browse our menu, order online, and schedule pickups. Something warm and modern. Hoping to launch soon!',
  },
  {
    name: 'Furniture Store',
    title: 'Forma Store',
    image: 'room',
    text: 'We need a modern online store for our furniture brand called Forma. We want a product catalog, a shopping cart, online payments and delivery tracking. We’ll provide the photos. Budget is $5,000.',
  },
  {
    name: 'Yoga Studio',
    title: 'Sol Yoga Booking',
    image: 'yoga',
    text: 'Build a booking website for our yoga studio called Sol Yoga. People should see classes and book sessions online. We have a logo and need the site ready by June 30.',
  },
  {
    name: 'Design Portfolio',
    title: 'Studio Arc Portfolio',
    image: 'arch',
    text: 'I want a minimal portfolio website for my architecture studio called Studio Arc. It needs a project gallery and a contact form. I can provide the images. Can we finish this in 4 weeks?',
  },
  {
    name: 'Coffee Shop',
    title: 'Hazel Coffee',
    image: 'coffee',
    text: 'I need a website for my coffee shop called Hazel. We want online ordering, a menu, and pickup scheduling. Budget: $2,500. It should look trendy.',
  },
];

export const types = [
  'bakery',
  'cafe',
  'shop',
  'studio',
  'portfolio',
  'digital',
  'services',
  'dining',
  'retail',
] as const;
export type Kind = (typeof types)[number];
export type Status = 'Confirmed' | 'Unclear' | 'Missing';
export type Finding = {
  label: string;
  status: Status;
  quote: string;
  // When the highlighted span crosses other messages, export the matched phrases only.
  excerpts?: string[];
  reason?: string;
  start: number;
  question: string;
  choices: string[];
};
export type Analysis = {
  text: string;
  kind: Kind;
  brand: string;
  findings: Finding[];
  engine: string;
};
export type Answers = Record<string, string>;
export type ResponseData = { tier: number; answers: Answers };
export type FormQuestion = {
  id: string;
  prompt: string;
  choices: string[];
  required: boolean;
  source?: string;
  priority?: 'High' | 'Medium' | 'Low';
};
export type FormDraft = { title: string; questions: FormQuestion[] };
export type ReviewAccess = { id: string; ownerToken: string; expiresAt: string };
export type TaskEdit = { original: string; text?: string; done?: boolean; removed?: boolean };
export type Approval = { name: string; approvedAt: string };
export type Signoff = ReviewAccess & { replyToken: string; text: string; approval?: Approval };
export type Project = {
  id: string;
  previousId?: string;
  signoff?: Signoff;
  receipts?: { id: string; text: string; approval: Approval }[];
  name: string;
  draft: string;
  analysis: Analysis | null;
  tier: number;
  // Only explicitly accepted answers belong in the client brief.
  answers: Answers;
  expectations?: Answers;
  notes?: Answers;
  reopen?: string[];
  omitted?: string[];
  summary?: string;
  additions?: Finding[];
  tasks?: Record<string, TaskEdit>;
  extras?: { id: string; text: string; done: boolean }[];
  reviewAccess?: ReviewAccess & { replyToken: string };
  sharedQuestions?: Review['questions'];
  priorReviews?: ReviewAccess[];
  autoName?: boolean;
  scope?: Scope;
  client?: ResponseData;
  share?: string;
  form?: FormDraft & { reviewedIds: string[] };
  googleForm?: { editUrl: string; responseUrl: string; snapshot: string; questionIds?: string[] };
};
export type Review = {
  signoff?: string;
  approval?: Approval;
  name: string;
  kind: Kind;
  brand: string;
  questions: (Pick<Finding, 'label' | 'question' | 'choices'> & { required?: boolean })[];
  scope?: Scope;
  reply?: ResponseData;
};

export const themes = {
  dining: {
    heading: 'Real food,\nmade here.',
    image: 'pizza',
    section: 'On the menu',
    menu: 'Menu',
    action: 'Order now',
    items: ['Pepperoni', 'Garden Pizza', 'Penne Rosso'],
    pictures: ['pepperoni', 'garden', 'penne'],
  },
  retail: {
    heading: 'Everyday\nessentials.',
    image: 'apparel',
    section: 'New arrivals',
    menu: 'Shop',
    action: 'Shop now',
    items: ['Field Jacket', 'Linen Top', 'Travel Edit'],
    pictures: ['jacket', 'linen', 'accessories'],
  },
  services: {
    heading: 'Here when\nyou need us.',
    image: 'lobby',
    section: 'Our services',
    menu: 'Services',
    action: 'Book now',
    items: ['Consultation', 'First visit', 'Follow-up'],
    pictures: ['office', 'welcome', 'reception'],
  },
  bakery: {
    heading: 'Baked fresh,\nevery day.',
    image: 'bakery',
    section: 'Our bestsellers',
    menu: 'Menu',
    action: 'Order now',
    items: [
      'Butter Croissant',
      'Berry Tart',
      'Sourdough Loaf',
      'Chocolate Cookie',
      'Cinnamon Roll',
      'Pain au Chocolat',
    ],
    pictures: ['butter', 'tart', 'loaf', 'cookie', 'roll', 'chocolate'],
  },
  cafe: {
    heading: 'Good coffee,\nbetter days.',
    image: 'coffee',
    section: 'House favorites',
    menu: 'Menu',
    action: 'Order now',
    items: ['Morning Latte', 'Espresso', 'Mocha', 'Butter Croissant'],
    pictures: ['latte', 'espresso', 'cocoa', 'butter'],
  },
  shop: {
    heading: 'Made for\nyour space.',
    image: 'room',
    section: 'Our collection',
    menu: 'Shop',
    action: 'Shop now',
    items: ['Arc Chair', 'Oak Lamp', 'Lake Sofa'],
    pictures: ['chair', 'lights', 'sofa'],
  },
  studio: {
    heading: 'Make time\nfor yourself.',
    image: 'yoga',
    section: 'Upcoming classes',
    menu: 'Classes',
    action: 'Book a class',
    items: ['Morning flow', 'Outdoor yoga', 'Restorative yoga'],
    pictures: ['stretch', 'outdoor', 'calm'],
  },
  portfolio: {
    heading: 'Ideas with\nperspective.',
    image: 'arch',
    section: 'Featured projects',
    menu: 'Work',
    action: 'See projects',
    items: ['Horizon', 'Vista', 'West Studio'],
    pictures: ['curve', 'round', 'building'],
  },
  digital: {
    heading: 'Less busy.\nMore done.',
    image: 'arch',
    section: 'Explore tools',
    menu: 'Tools',
    action: 'Get started',
    items: ['New workspace', 'Project board', 'Activity reports'],
    pictures: ['curve', 'building', 'round'],
  },
};

export const categories: Record<Kind, string> = {
  bakery: 'Bakery',
  cafe: 'Café',
  dining: 'Restaurant',
  retail: 'Fashion',
  shop: 'Store',
  services: 'Services',
  studio: 'Studio',
  digital: 'Digital product',
  portfolio: 'Portfolio',
};
export const levels = ['Basic', 'Standard', 'Advanced'];
const flow = {
  dining: [
    'Food menu',
    'Online ordering',
    'Pickup scheduling',
    'Delivery options',
    'Order tracking',
  ],
  retail: [
    'Product catalog',
    'Shopping cart',
    'Online checkout',
    'Delivery options',
    'Order tracking',
  ],
  services: [
    'Service directory',
    'Online appointments',
    'Appointment checkout',
    'Private sessions',
    'Booking history',
  ],
  bakery: [
    'Menu catalog',
    'Online ordering',
    'Pickup scheduling',
    'Delivery options',
    'Order tracking',
  ],
  cafe: [
    'Drink menu',
    'Online ordering',
    'Pickup scheduling',
    'Delivery options',
    'Order tracking',
  ],
  shop: [
    'Product catalog',
    'Shopping cart',
    'Online checkout',
    'Delivery options',
    'Order tracking',
  ],
  studio: [
    'Class schedule',
    'Online bookings',
    'Class checkout',
    'Private sessions',
    'Booking history',
  ],
  portfolio: [
    'Project gallery',
    'Project case studies',
    'Inquiry form',
    'Consultation booking',
    'Inquiry history',
  ],
  digital: [
    'Feature overview',
    'Interactive workspace',
    'Task management',
    'Team invitations',
    'Activity log',
  ],
};
export function features(kind: Kind, tier: number) {
  return ['Responsive website', 'About & contact', ...flow[kind].slice(0, 1 + tier * 2)];
}
function evidence(a: Analysis, label: string) {
  return a.findings.find((f) => f.label === label && f.status === 'Confirmed')?.quote;
}
export function projectTitle(a: Analysis) {
  const business = evidence(a, 'Business name');
  const type = evidence(a, 'Project type');
  const title = type ? type.replace(/\b\w/g, (letter) => letter.toUpperCase()) : 'Project';
  const prefix = business || (a.kind !== 'digital' ? categories[a.kind] : '');
  return (prefix === title ? title : `${prefix} ${title}`).trim().slice(0, 70);
}
export function suggestedScope(kind: Kind, brand: string, currency = 'USD'): Scope {
  const theme = themes[kind];
  return {
    kind,
    brand,
    currency,
    headline: theme.heading,
    about: '',
    contact: '',
    items: theme.items.map((name) => ({ name, price: null })),
    packages: levels.map((name, i) => ({
      name,
      price: null,
      days: null,
      features: features(kind, i),
    })),
  };
}

export const featureLabels = [
  'Blog',
  'CMS',
  'Newsletter',
  'Content management',
  'Logo design',
  'Brand guide',
  'Social posts',
  'Accounts',
  'Search',
  'Notifications',
  'Contact form',
  'Admin tools',
  'Reporting',
  'Subscription',
  'Messaging',
  'Ratings',
  'Payments',
  'Booking',
  'Gallery',
  'Cart',
  'Product catalog',
  'Online ordering',
  'Pickup scheduling',
  'Delivery',
  'Menu browsing',
  'Mobile layout',
];

// A proposal is public. Do not derive it from private answers or copy message text into it.
export function projectScope(p: Project): Scope {
  if (p.scope) return p.scope;
  const a = p.analysis!;
  const brand = evidence(a, 'Business name') || (a.text.includes(a.brand) ? a.brand : '') || p.name;
  const scope = suggestedScope(
    a.kind,
    brand.slice(0, 100),
    currencyOf(evidence(a, 'Budget') || ''),
  );
  const deliverable = evidence(a, 'Project type');
  const requests = resolve(p).filter((f) => f.resolved && !f.decision && !isExclusion(f.quote));

  scope.packages.forEach((option, i) => {
    if (deliverable && !/^web ?site$/i.test(deliverable)) option.features[0] = deliverable;
    for (const { label } of requests) {
      if (!featureLabels.includes(label) || includesFeature(option.features, label)) continue;
      if (
        i === 2 ||
        (i === 1 && !['Delivery', 'Reporting', 'Admin tools', 'Subscription'].includes(label))
      ) {
        option.features.push(label);
      }
    }
  });
  return scope;
}
export function includesFeature(list: string[], label: string) {
  const alias: Record<string, RegExp> = {
    'Menu browsing': /menu/i,
    'Mobile layout': /mobile|responsive/i,
    Payments: /payments?|checkout/i,
    Booking: /booking|appointment/i,
    'Contact form': /contact form|inquiry form/i,
  };
  return list.some(
    (feature) => alias[label]?.test(feature) || feature.toLowerCase().includes(label.toLowerCase()),
  );
}
export function isUncertain(value = '') {
  const text = value.trim().toLowerCase().replace(/[.’']/g, '').replace(/\s+/g, ' ');
  return (
    !/[\p{L}\p{N}]/u.test(text) ||
    /(?:पता नहीं|शायद|बाद में|अभी तय नहीं|जल्दी|लगभग|no sé|\b(?:pata nahi[n]?|shayad|baad me[in]*|jaldi|lagbhag|not (?:yet )?(?:final|approved|fixed)|roughly|approximately|approx|estimated|around|tentative|por confirmar|quizás|tal vez)\b)/iu.test(
      text,
    ) ||
    /\b(tbd|tbc|tba|idk|unknown|unsure|uncertain|undecided|unconfirmed|not (?:yet )?(?:known|sure|confirmed|decided|finalized|finalised|set)|to be (?:decided|determined|confirmed|discussed|announced)|discuss later|dont know|maybe|perhaps|possibly|pending|no idea|not specified|if needed)\b/i.test(
      text,
    ) ||
    /^(?:later|soon|asap|quickly|urgent|flexible|t b d|n\s*\/?\s*a|none yet|not yet|still deciding|to confirm|to discuss|placeholder|unspecified|dunno|will confirm|let me check|undetermined)\W*$/.test(
      text,
    )
  );
}

export function isExclusion(value: string) {
  return /नही|मत जोड़|बिना|\b(?:nahi+n?|nhi|mat (?:chahiye|karo|rakhna)|sin|excluir|fuera de alcance|no|not (?:needed|required|included|wanted|allowed|in scope)|without|exclude[ds]?|excluding|out[ -]of[ -]scope|outside (?:the )?scope|do not|don['’]t|unnecessary|avoid|skip|omit|leave out)\b/i.test(
    value,
  );
}

export function needsClarification(field: Pick<Finding, 'label' | 'quote'>, value = '') {
  // A bare yes to “stay out of scope?” must never become a positive task.
  if (/^(?:yes|no|ok|sure|yep|nope)\W*$/i.test(value.trim())) {
    return isExclusion(field.quote) || !featureLabels.includes(field.label);
  }
  if (/^(?:हाँ|हां|नहीं|नही|haan?|nahi+n?|nhi|sí|si|vale)[.! ]*$/iu.test(value.trim())) return true;
  if (
    field.label === 'Budget' &&
    /(?:[≈~]|करीब|आसपास|अनुमानित|\b(?:about|ballpark|estimate|karib|kareeb|aas ?paas|aprox|aproximadamente|alrededor de|cerca de)\b)/iu.test(
      value,
    )
  )
    return true;
  return isUncertain(value);
}

export function priorityFor(label: string, conflict = false): 'High' | 'Medium' | 'Low' {
  if (
    conflict ||
    [
      'Core features',
      'Deliverable',
      'Project type',
      'Page count',
      'Pages',
      'Timeline',
      'Budget',
      'Acceptance criteria',
      'Technology',
      'Languages',
      'Accessibility',
      'Performance',
    ].includes(label)
  )
    return 'High';
  return ['Visual style', 'Logo', 'Business name', 'Ratings'].includes(label) ? 'Low' : 'Medium';
}

export function resetDecision(p: Project, label: string): Partial<Project> {
  const answers = { ...p.answers };
  const notes = { ...p.notes };
  delete answers[label];
  delete notes[label];
  return { answers, notes, reopen: p.reopen?.filter((key) => key !== label) };
}

export function reopenDecision(p: Project, label: string): Partial<Project> {
  const clean = resetDecision(p, label);
  return { ...clean, reopen: [...(clean.reopen || []), label] };
}

export function acceptDecision(p: Project, label: string, value: string): Partial<Project> {
  const field = (p.analysis?.findings || [])
    .concat(p.additions || [])
    .find((f) => f.label === label);
  if (!field || needsClarification(field, value)) return {};
  return { ...resetDecision(p, label), answers: { ...p.answers, [label]: value.trim() } };
}

// Detached links must remain revocable even after edits create a new snapshot.
export function detachReview(p: Project): Partial<Project> {
  const priorReviews = [...(p.priorReviews || [])];
  if (p.reviewAccess) {
    const { id, ownerToken, expiresAt } = p.reviewAccess;
    priorReviews.push({ id, ownerToken, expiresAt });
  }
  return {
    share: undefined,
    reviewAccess: undefined,
    sharedQuestions: undefined,
    priorReviews,
    client: undefined,
  };
}

export function resolve(project: Project) {
  const source = [...(project.analysis?.findings || []), ...(project.additions || [])];
  return source
    .filter((f) => !project.omitted?.includes(f.label))
    .map((f) => {
      const answer = project.answers[f.label]?.trim();
      const decision = needsClarification(f, answer) ? undefined : answer;
      const expectation = project.expectations?.[f.label]?.trim();
      const reply = project.client?.answers[f.label]?.trim();
      const reference = decision || expectation;
      const conflict = !!reply && !!reference && reply.toLowerCase() !== reference.toLowerCase();
      const fromSource =
        f.status === 'Confirmed' && !project.reopen?.includes(f.label) && !isUncertain(f.quote);
      // A client reply, even a matching one, still needs deliberate acceptance.
      const resolved = !conflict && (!!decision || (fromSource && !reply));
      const current: Status = resolved
        ? 'Confirmed'
        : conflict || reply || f.status === 'Confirmed'
          ? 'Unclear'
          : f.status;
      return {
        ...f,
        choices: choicesFor(f, project.scope),
        decision,
        expectation,
        reply,
        resolved,
        conflict,
        current,
      };
    });
}
export function riskList(p: Project) {
  const decisions = resolve(p);
  const unresolved = decisions.filter((f) => !f.resolved);
  const clarification = new Map(p.form?.questions.map((q) => [q.source, q.prompt]));
  const risks = unresolved.map((f) =>
    f.conflict
      ? {
          title: `${f.label} mismatch`,
          level: 'High',
          description: `The client answered “${f.reply}”. Your answer: ${f.decision || f.expectation || 'not set'}.`,
          action: 'Discuss the difference under Alignment before quoting.',
        }
      : {
          title: `${f.label} not settled`,
          level: priorityFor(f.label),
          description:
            (
              {
                Budget: 'A price mismatch could force a last-minute scope cut or unpaid work.',
                Timeline: 'A vague launch window can turn a normal review into a rush job.',
                'Visual style':
                  'Different interpretations could trigger a full redesign after approval.',
                'Content owner':
                  'Missing assets could block launch even when development is finished.',
              } as Record<string, string>
            )[f.label] ||
            `An unspoken assumption about ${f.label.toLowerCase()} could lead to rework.`,
          action: clarification.get(f.label) || f.question,
        },
  );
  const answer = (name: string) => {
    const field = decisions.find((f) => f.label === name);
    return field?.reply || field?.decision || (field?.resolved ? field.quote : '');
  };
  const scope = projectScope(p);
  const selected = scope.packages[p.tier];
  const budget = answer('Budget');
  if (selected.price !== null && budgetBelow(budget, selected.price, scope.currency))
    risks.unshift({
      title: 'Budget below scope estimate',
      level: 'High',
      description: `The budget (${budget}) falls below the ${selected.name} estimate of ${money(selected.price, scope.currency)}.`,
      action: 'Reduce scope or get a revised budget before promising these features.',
    });
  const timeline = answer('Timeline');
  const days = windowDays(timeline);
  if (days !== null && selected.days !== null && days < selected.days)
    risks.unshift({
      title: 'Launch window too short',
      level: 'High',
      description: `${timeline} is shorter than the ${duration(selected.days)} planned for ${selected.name}.`,
      action: 'Split out a smaller first release or agree on a later deadline.',
    });
  const excluded = decisions.filter(
    (f) =>
      f.resolved &&
      !isExclusion(f.decision || f.quote) &&
      featureLabels.includes(f.label) &&
      !includesFeature(selected.features, f.label),
  );
  if (excluded.length)
    risks.unshift({
      title: 'Requested features outside the selected scope',
      level: 'High',
      description: `${selected.name} does not include: ${excluded.map((f) => f.label).join(', ')}.`,
      action: 'Compare the other packages or edit this scope before quoting.',
    });
  if (p.client && p.client.tier !== p.tier)
    risks.unshift({
      title: 'Scope mismatch',
      level: 'High',
      description: `Your client chose ${scope.packages[p.client.tier].name} and you chose ${selected.name}.`,
      action: 'Agree on one version and document any exclusions.',
    });
  if (
    selected.features.some((item) =>
      /checkout|integration|tracking|payments|subscription/i.test(item),
    )
  )
    risks.push({
      title: 'Integration delays',
      level: 'Medium',
      description: `${selected.name} may depend on access to external services.`,
      action: 'Confirm account ownership and access before committing to a launch date.',
    });
  const order = ['High', 'Medium', 'Low'];
  return risks.sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level));
}
export function internalAppendix(p: Project) {
  const a = p.analysis!;
  const scope = projectScope(p);
  const levels = scope.packages.map((option) => option.name);
  const pricing = estimate(scope, p.tier);
  return [
    '## Internal notes — do not forward',
    '## Original brief',
    a.text,
    `## Proposed scope: ${levels[p.tier]}`,
    ...(pricing ? [`Proposed estimate: ${pricing}`] : []),
    scope.packages[p.tier].features.map((f) => `- ${f}`).join('\n'),
    ...(p.client
      ? [
          '## Client feedback',
          levels[p.client.tier],
          ...Object.entries(p.client.answers).map(([k, v]) => `${k}: ${v}`),
        ]
      : []),
    '## Pre-mortem',
    ...riskList(p).map((r) => `- ${r.title}: ${r.action}`),
  ].join('\n\n');
}
