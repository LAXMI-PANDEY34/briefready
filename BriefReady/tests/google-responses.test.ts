import assert from 'node:assert/strict';
import test from 'node:test';
import type { FormDraft, Project } from '../lib/model';
import { report, saveDraft } from '../lib/report';
import { matchQuestions, notePatch, publishedQuestions } from '../lib/google-responses';

const draft: FormDraft = {
  title: 'Follow-up',
  questions: [
    { id: 'finding:Budget', source: 'Budget', prompt: ' Budget? ', required: true, choices: [] },
    {
      id: 'finding:Timeline',
      source: 'Timeline',
      prompt: 'When?',
      required: true,
      choices: ['June', 'July'],
    },
    { id: 'extra', prompt: 'Other?', required: false, choices: [] },
  ],
};
const googleForm = {
  editUrl: 'https://docs.google.com/forms/d/form_1/edit',
  responseUrl: 'https://docs.google.com/forms/d/e/public/viewform',
  snapshot: JSON.stringify(draft),
};
const p: Project = {
  id: 'p',
  name: 'Website',
  draft: 'Website',
  tier: 1,
  answers: {},
  googleForm,
  notes: { Budget: 'Old note', Other: 'Keep' },
  analysis: {
    brand: '',
    text: 'Website',
    kind: 'shop',
    engine: 'test',
    findings: ['Budget', 'Timeline'].map((label) => ({
      label,
      question: label,
      choices: [],
      quote: '',
      start: -1,
      status: 'Missing',
    })),
  },
};
const budget = {
  title: 'Budget?',
  questionItem: { question: { questionId: 'a', required: true, textQuestion: {} } },
};
const timeline = {
  title: 'When?',
  questionItem: {
    question: {
      questionId: 'b',
      required: true,
      choiceQuestion: { type: 'RADIO', options: [{ value: 'June' }, { value: 'July' }] },
    },
  },
};
const remote = {
  formId: 'form_1',
  responderUri: googleForm.responseUrl,
  items: [
    budget,
    timeline,
    { title: 'Other?', questionItem: { question: { questionId: 'c', textQuestion: {} } } },
  ],
};
const text = (value: string) => ({ textAnswers: { answers: [{ value }] } });
const submission = {
  lastSubmittedTime: '2026-04-02T03:00:00.000Z',
  createTime: '2026-04-01T01:00:00Z',
  respondentEmail: 'unwanted@example.com',
  responseId: 'unwanted',
  answers: { b: text('July'), a: text('  $5000  '), c: text('unwanted') },
};
const signal = new AbortController().signal;

test('Google authorization uses only drive.file, including on a denied request', async (t) => {
  const env = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  t.after(() => {
    if (env === undefined) delete process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    else process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = env;
    if (original) Object.defineProperty(globalThis, 'window', original);
    else Reflect.deleteProperty(globalThis, 'window');
  });
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = 'test-app';
  let denied = false;
  const oauth2: NonNullable<Window['google']>['accounts']['oauth2'] = {
    initTokenClient(options) {
      assert.equal(options.scope, 'https://www.googleapis.com/auth/drive.file');
      return { requestAccessToken: () => options.callback(denied ? {} : { access_token: 'test' }) };
    },
  };
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { google: { accounts: { oauth2 } } },
  });
  const { authorize } = await import('../lib/google-forms');
  assert.equal(await authorize(), 'test');
  denied = true;
  await assert.rejects(authorize(), /not granted/);
});

test('creation captures IDs without reading replies; new forms reject replaced or edited questions', async (t) => {
  const { createForm } = await import('../lib/google-forms');
  const mock = t.mock.method(globalThis, 'fetch', async (url: string) => {
    assert.ok(!url.includes('/responses'));
    return Response.json({
      formId: remote.formId,
      responderUri: googleForm.responseUrl,
      replies: ['a', 'b', 'c'].map((id) => ({ createItem: { questionId: [id] } })),
    });
  });
  const created = await createForm(draft, 'test');
  assert.equal(mock.mock.callCount(), 4);
  assert.deepEqual(created.questionIds, ['a', 'b', 'c']);
  assert.equal(created.snapshot, googleForm.snapshot);
  const saved = publishedQuestions(JSON.parse(JSON.stringify(created)))!;
  assert.equal(matchQuestions(p, saved, remote).size, 2);
  const edited = structuredClone(remote);
  edited.items.reverse();
  assert.equal(matchQuestions(p, saved, edited).size, 2);
  edited.items[2].title = 'Different question';
  edited.items[1].questionItem.question.questionId = 'replacement';
  assert.equal(matchQuestions(p, saved, edited).size, 0);
});

test('legacy links map by published wording and type, not position or the latest draft', async (t) => {
  const { loadResponses } = await import('../lib/google-forms');
  const project = { ...p, form: saveDraft(p, { title: 'Changed', questions: [] }) };
  const before = structuredClone(project);
  const urls: URL[] = [];
  t.mock.method(globalThis, 'fetch', async (path: string, init: RequestInit) => {
    const url = new URL(path);
    urls.push(url);
    assert.equal(url.origin, 'https://forms.googleapis.com');
    assert.equal(init.cache, 'no-store');
    assert.equal(init.redirect, 'error');
    assert.equal(new Headers(init.headers).get('Authorization'), 'Bearer ephemeral');
    assert.equal(init.body, undefined);
    assert.doesNotMatch(path, /ephemeral|Old note|respondentEmail/);
    if (urls.length === 1) return Response.json({ ...remote, items: [...remote.items].reverse() });
    if (urls.length === 2)
      return Response.json({
        responses: [{ createTime: '2026-04-01T05:00:00Z', answers: { a: text('First') } }],
        nextPageToken: 'a+b/c=',
      });
    return Response.json({ responses: [submission] });
  });
  const preview = await loadResponses(project, 'ephemeral', signal);
  assert.deepEqual(
    urls.map((url) => url.pathname),
    ['/v1/forms/form_1', '/v1/forms/form_1/responses', '/v1/forms/form_1/responses'],
  );
  assert.equal(urls[2].searchParams.get('pageToken'), 'a+b/c=');
  assert.equal(preview.more, false);
  assert.equal(preview.submissions.length, 2);
  assert.equal(preview.submissions[0].submitted, submission.lastSubmittedTime);
  assert.doesNotMatch(JSON.stringify(preview), /ephemeral|unwanted|a\+b/);
  assert.deepEqual(project, before);
  const [budgetNote, timelineNote] = preview.submissions[0].notes;
  assert.deepEqual(budgetNote, {
    label: 'Budget',
    prompt: 'Budget?',
    previous: 'Old note',
    value: '$5000',
  });
  assert.equal(timelineNote.value, 'July');
  const patch = notePatch(project, [timelineNote]);
  assert.deepEqual(patch, { notes: { Budget: 'Old note', Other: 'Keep', Timeline: 'July' } });
  assert.deepEqual(report({ ...project, ...patch }), report(project));
  assert.deepEqual(notePatch(project, [budgetNote]), {
    notes: { Budget: '$5000', Other: 'Keep' },
  });
  assert.equal(notePatch(project, []), undefined);
  assert.equal(notePatch(project, [{ ...budgetNote, previous: undefined }]), undefined);
  assert.equal(notePatch({ ...project, notes: { Budget: 'Edited' } }, [budgetNote]), undefined);
  const changed = { ...project, answers: { Budget: '$1' } };
  assert.equal(notePatch(changed, [timelineNote, budgetNote]), undefined);
  assert.equal(notePatch({ ...project, omitted: ['Timeline'] }, [timelineNote]), undefined);
  assert.deepEqual(project, before);
});

test('skip ambiguous, changed, omitted, and closed findings, including previously published questions', () => {
  const saved = publishedQuestions(googleForm)!;
  const duplicate = {
    ...budget,
    questionItem: { question: { questionId: 'x', textQuestion: {} } },
  };
  const changed = structuredClone(timeline);
  changed.questionItem.question.choiceQuestion.options.reverse();
  assert.equal(
    matchQuestions(p, saved, { ...remote, items: [duplicate, budget, changed] }).size,
    0,
  );
  assert.equal(
    matchQuestions(p, saved, { ...remote, items: [{ ...budget, title: 'Cost?' }] }).size,
    0,
  );
  assert.equal(
    matchQuestions(p, saved, {
      ...remote,
      items: [{ ...budget, description: 'Different currency' }],
    }).size,
    0,
  );
  const closed = { ...p, answers: { Budget: '$200' }, omitted: ['Timeline'] };
  assert.equal(matchQuestions(closed, saved, remote).size, 0);
  assert.throws(() => matchQuestions(p, saved, { ...remote, formId: 'wrong' }), /verify/);
});

test('invalid, unsupported or long answers never become notes; empty lists and bounded pagination', async (t) => {
  const { loadResponses } = await import('../lib/google-forms');
  let page: object = {};
  const mock = t.mock.method(globalThis, 'fetch', async (url: string) =>
    Response.json(url.includes('/responses?') ? page : remote),
  );
  assert.equal((await loadResponses(p, 'test', signal)).submissions.length, 0);
  page = {
    responses: [
      { ...submission, lastSubmittedTime: 'invalid' },
      ...[
        text(' '),
        text('a'.repeat(401)),
        { fileUploadAnswers: {} },
        { questionId: 'wrong', ...text('x') },
        { textAnswers: { answers: [{ value: '1' }, { value: '2' }] } },
      ].map((a) => ({ ...submission, answers: { a, b: text('not a choice') } })),
    ],
  };
  const preview = await loadResponses(p, 'test', signal);
  assert.equal(preview.skipped, 6);
  assert.deepEqual(preview.submissions, []);
  page = { responses: [submission], nextPageToken: 'more' };
  const limited = await loadResponses(p, 'test', signal);
  assert.equal(limited.more, true);
  assert.equal(mock.mock.callCount(), 2 + 2 + 6);
});

test('invalid saved links and snapshots fail before fetching; API errors never expose raw data', async (t) => {
  const { loadResponses } = await import('../lib/google-forms');
  let status = 403;
  const mock = t.mock.method(globalThis, 'fetch', async () => new Response('private', { status }));
  for (const malformed of [
    undefined,
    { ...googleForm, snapshot: '{' },
    { ...googleForm, editUrl: 'https://evil.example/forms/d/id/edit' },
    { ...googleForm, editUrl: 'https://docs.google.com/forms/d/../edit' },
  ]) {
    await assert.rejects(loadResponses({ ...p, googleForm: malformed }, 'test', signal), /invalid/);
  }
  assert.equal(mock.mock.callCount(), 0);
  await assert.rejects(loadResponses(p, 'test', signal), /account/);
  status = 500;
  await assert.rejects(loadResponses(p, 'test', signal), /unavailable/);
  status = 200;
  await assert.rejects(loadResponses(p, 'test', signal), /Could not read/);
});
