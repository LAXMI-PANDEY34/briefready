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
  start: number;
  question: string;
  choices: string[];
};
export type Analysis = { text: string; kind: Kind; brand: string; findings: Finding[]; engine: string };
export type Answers = Record<string, string>;
export type ResponseData = { tier: number; answers: Answers };
export type FormQuestion = {
  id: string;
  prompt: string;
  choices: string[];
  required: boolean;
  source?: string;
};
export type FormDraft = { title: string; questions: FormQuestion[] };
export type Project = {
  id: string;
  name: string;
  draft: string;
  analysis: Analysis | null;
  tier: number;
  answers: Answers;
  client?: ResponseData;
  share?: string;
  form?: FormDraft & { reviewedIds: string[] };
  googleForm?: { editUrl: string; responseUrl: string; snapshot: string };
};
export type Review = {
  name: string;
  kind: Kind;
  brand: string;
  questions: Pick<Finding, 'label' | 'question' | 'choices'>[];
  reply?: ResponseData;
};

export const themes = {
  dining: {
    brand: 'Forno',
    heading: 'Real food,\nmade here.',
    image: 'pizza',
    section: 'On the menu',
    menu: 'Menu',
    action: 'Order now',
    items: ['Pepperoni', 'Garden Pizza', 'Penne Rosso'],
    pictures: ['pepperoni', 'garden', 'penne'],
    prices: [18, 16, 15],
  },
  retail: {
    brand: 'Maison',
    heading: 'Everyday\nessentials.',
    image: 'apparel',
    section: 'New arrivals',
    menu: 'Shop',
    action: 'Shop now',
    items: ['Field Jacket', 'Linen Top', 'Travel Edit'],
    pictures: ['jacket', 'linen', 'accessories'],
    prices: [96, 54, 84],
  },
  services: {
    brand: 'Evergreen',
    heading: 'Here when\nyou need us.',
    image: 'lobby',
    section: 'Our services',
    menu: 'Services',
    action: 'Book now',
    items: ['Consultation', 'First visit', 'Follow-up'],
    pictures: ['office', 'welcome', 'reception'],
    prices: [40, 75, 55],
  },
  bakery: {
    brand: 'Crumb & Co.',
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
    prices: [4, 6, 8, 3, 5, 5],
  },
  cafe: {
    brand: 'Hazel',
    heading: 'Good coffee,\nbetter days.',
    image: 'coffee',
    section: 'House favorites',
    menu: 'Menu',
    action: 'Order now',
    items: ['Morning Latte', 'Espresso', 'Mocha', 'Butter Croissant'],
    pictures: ['latte', 'espresso', 'cocoa', 'butter'],
    prices: [5, 3, 6, 4],
  },
  shop: {
    brand: 'Forma',
    heading: 'Made for\nyour space.',
    image: 'room',
    section: 'Our collection',
    menu: 'Shop',
    action: 'Shop now',
    items: ['Arc Chair', 'Oak Lamp', 'Lake Sofa'],
    pictures: ['chair', 'lights', 'sofa'],
    prices: [189, 129, 799],
  },
  studio: {
    brand: 'Sol Yoga',
    heading: 'Make time\nfor yourself.',
    image: 'yoga',
    section: 'Upcoming classes',
    menu: 'Classes',
    action: 'Book a class',
    items: ['Morning flow', 'Outdoor yoga', 'Restorative yoga'],
    pictures: ['stretch', 'outdoor', 'calm'],
    prices: [24, 28, 32],
  },
  portfolio: {
    brand: 'Studio Arc',
    heading: 'Ideas with\nperspective.',
    image: 'arch',
    section: 'Featured projects',
    menu: 'Work',
    action: 'See projects',
    items: ['Horizon', 'Vista', 'West Studio'],
    pictures: ['curve', 'round', 'building'],
    prices: [],
  },
  digital: {
    brand: 'Orbit',
    heading: 'Less busy.\nMore done.',
    image: 'arch',
    section: 'Explore tools',
    menu: 'Tools',
    action: 'Get started',
    items: ['New workspace', 'Project board', 'Activity reports'],
    pictures: ['curve', 'building', 'round'],
    prices: [],
  },
};

export const levels = ['Basic', 'Standard', 'Advanced'];
export const costs = ['$800 – $1,200', '$2,000 – $3,500', '$5,000 – $8,000'];
export const weeks = ['1–2 weeks', '3–5 weeks', '6–10 weeks'];
const flow = {
  dining: ['Food menu', 'Online ordering', 'Pickup scheduling', 'Delivery options', 'Order tracking'],
  retail: ['Product catalog', 'Shopping cart', 'Online checkout', 'Delivery options', 'Order tracking'],
  services: [
    'Service directory',
    'Online appointments',
    'Appointment checkout',
    'Private sessions',
    'Booking history',
  ],
  bakery: ['Menu catalog', 'Online ordering', 'Pickup scheduling', 'Delivery options', 'Order tracking'],
  cafe: ['Drink menu', 'Online ordering', 'Pickup scheduling', 'Delivery options', 'Order tracking'],
  shop: ['Product catalog', 'Shopping cart', 'Online checkout', 'Delivery options', 'Order tracking'],
  studio: ['Class schedule', 'Online bookings', 'Class checkout', 'Private sessions', 'Booking history'],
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
export function resolve(project: Project) {
  return (
    project.analysis?.findings.map((f) => {
      const decision = project.answers[f.label]?.trim();
      const reply = project.client?.answers[f.label]?.trim();
      const conflict = !!reply && reply.toLowerCase() !== decision?.toLowerCase();
      const resolved = !conflict && (f.status === 'Confirmed' || !!decision);
      return {
        ...f,
        decision,
        reply,
        resolved,
        conflict,
        current: (resolved ? 'Confirmed' : conflict ? 'Unclear' : f.status) satisfies Status,
      };
    }) ?? []
  );
}
export function riskList(p: Project) {
  const decisions = resolve(p);
  const unresolved = decisions.filter((f) => !f.resolved);
  const risks = unresolved.map((f) =>
    f.conflict
      ? {
          title: `${f.label} mismatch`,
          level: 'High',
          description: `The client answered “${f.reply}”. Your answer: ${f.decision || 'not set'}.`,
          action: 'Discuss the difference under Alignment before quoting.',
        }
      : {
          title: `${f.label} not settled`,
          level: 'High',
          description:
            (
              {
                Budget: 'A price mismatch could force a last-minute scope cut or unpaid work.',
                Timeline: 'A vague launch window can turn a normal review into a rush job.',
                'Visual style': 'Different interpretations could trigger a full redesign after approval.',
                'Content owner': 'Missing assets could block launch even when development is finished.',
              } as Record<string, string>
            )[f.label] || `An unspoken assumption about ${f.label.toLowerCase()} could lead to rework.`,
          action: f.question,
        },
  );
  const answer = (name: string) => {
    const field = decisions.find((f) => f.label === name);
    return field?.reply || field?.decision || (field?.resolved ? field.quote : '');
  };
  const budget = answer('Budget').replaceAll(',', '');
  const amounts = Array.from(
    budget.matchAll(/\$\s*(\d+(?:\.\d+)?)\s*(k)?/gi),
    (m) => Number(m[1]) * (m[2] ? 1000 : 1),
  );
  const minCost = [800, 2000, 5000][p.tier];
  if (
    amounts.length &&
    !/above|over|at least|\+/i.test(budget) &&
    (Math.max(...amounts) < minCost || (/under|below/i.test(budget) && Math.max(...amounts) === minCost))
  )
    risks.unshift({
      title: 'Budget below scope estimate',
      level: 'High',
      description: `The budget (${answer('Budget')}) falls below the ${levels[p.tier]} estimate of ${costs[p.tier]}.`,
      action: 'Reduce scope or get a revised budget before promising these features.',
    });
  const timeline = answer('Timeline');
  const duration = timeline.match(/(\d+)\s*(week|day)s?/i);
  if (
    duration &&
    Number(duration[1]) * (duration[2].toLowerCase() === 'week' ? 7 : 1) < [7, 21, 42][p.tier]
  )
    risks.unshift({
      title: 'Launch window too short',
      level: 'High',
      description: `${timeline} is shorter than the ${weeks[p.tier]} typically needed for this option.`,
      action: 'Split out a smaller first release or agree on a later deadline.',
    });
  if (p.tier < 2 && decisions.some((f) => f.label === 'Delivery' && f.resolved))
    risks.unshift({
      title: 'Delivery not covered',
      level: 'High',
      description: 'Delivery appears in the brief but is not included in this option.',
      action: 'Ask if pickup is enough, or compare with Advanced.',
    });
  const uncertain = decisions.filter(
    (f) =>
      f.resolved &&
      [
        'Accounts',
        'Search',
        'Admin tools',
        'Notifications',
        'Subscription',
        'Ratings',
        'Messaging',
        'Reporting',
      ].includes(f.label),
  );
  if (uncertain.length)
    risks.unshift({
      title: 'Requested features outside the prototype',
      level: 'High',
      description: `The proposed scope does not explicitly include: ${uncertain.map((f) => f.quote).join(', ')}.`,
      action: 'Confirm which items belong in the first release and price the additional work separately.',
    });
  if (p.tier === 0 && /order|cart|pay|book|form/i.test(p.analysis?.text || ''))
    risks.unshift({
      title: 'Basic scope may be too small',
      level: 'High',
      description:
        'The request mentions interactive features, but Basic only covers browsing and contact details.',
      action: 'Compare the Standard prototype with the client before quoting.',
    });
  if (p.client && p.client.tier !== p.tier)
    risks.unshift({
      title: 'Scope mismatch',
      level: 'High',
      description: `Your client chose ${levels[p.client.tier]} and you chose ${levels[p.tier]}.`,
      action: 'Agree on one version and document any exclusions.',
    });
  if (p.tier === 2)
    risks.push({
      title: 'Integration delays',
      level: 'Medium',
      description: 'Advanced workflows may depend on access to external services.',
      action: 'Confirm account ownership and access before committing to a launch date.',
    });
  risks.push({
    title: 'Unbounded revisions',
    level: 'Medium',
    description: 'Without an acceptance checklist, feedback can keep expanding the work.',
    action: 'Agree on final sign-off criteria and a revision limit.',
  });
  return risks;
}
export function exportBrief(p: Project) {
  const a = p.analysis!;
  const lines = resolve(p).map(
    (f) =>
      `- [${f.conflict ? 'Conflict' : f.decision ? 'Reviewed' : f.status}] ${f.label}: ${f.decision || f.quote || 'To be confirmed'}${!f.resolved ? ' — ' + f.question : ''}`,
  );
  return [
    `# ${p.name}`,
    '## Original brief',
    a.text,
    '## Findings',
    lines.join('\n'),
    `## Proposed scope: ${levels[p.tier]}`,
    `Indicative estimate: ${costs[p.tier]} USD · ${weeks[p.tier]}`,
    features(a.kind, p.tier)
      .map((f) => `- ${f}`)
      .join('\n'),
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
