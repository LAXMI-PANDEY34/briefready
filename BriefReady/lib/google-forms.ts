import { z } from 'zod';
import type { FormDraft, Project } from './model';
import {
  createdQuestionIds,
  matchQuestions,
  previewSubmission,
  publishedQuestions,
  type PublishedForm,
  type Submission,
} from './google-responses';
import { formError } from './report';

export const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

type TokenOptions = {
  client_id: string;
  scope: string;
  callback: (data: { access_token?: string }) => void;
  error_callback: () => void;
};

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: { initTokenClient(options: TokenOptions): { requestAccessToken(): void } };
      };
    };
  }
}

// The short-lived token stays in the browser and is never stored with the project.
export function authorize() {
  return new Promise<string>((resolve, reject) => {
    if (!clientId || !window.google?.accounts?.oauth2)
      return reject(new Error('Google sign-in is unavailable. Reload and try again.'));
    try {
      window.google.accounts.oauth2
        .initTokenClient({
          client_id: clientId,
          scope: 'https://www.googleapis.com/auth/drive.file',
          callback: (data) =>
            typeof data?.access_token === 'string' && data.access_token
              ? resolve(data.access_token)
              : reject(new Error('Google access was not granted.')),
          error_callback: () =>
            reject(new Error('Sign-in closed or blocked. Allow popups and try again.')),
        })
        .requestAccessToken();
    } catch {
      reject(new Error('Google sign-in failed. Check the client configuration and try again.'));
    }
  });
}

export function formRequests(draft: FormDraft) {
  return draft.questions.map((q, index) => ({
    createItem: {
      location: { index },
      item: {
        title: q.prompt.trim(),
        questionItem: {
          question: {
            required: q.required,
            ...(q.choices.length
              ? {
                  choiceQuestion: {
                    type: 'RADIO',
                    options: q.choices.map((value) => ({ value: value.trim() })),
                  },
                }
              : { textQuestion: { paragraph: false } }),
          },
        },
      },
    },
  }));
}

export class IncompleteForm extends Error {
  constructor(public editUrl: string) {
    super(
      'Google created a draft but could not finish publishing. Check it in Google Forms before trying again.',
    );
  }
}

export async function createForm(draft: FormDraft, token: string): Promise<PublishedForm> {
  const error = formError(draft);
  if (error) throw new Error(error);
  async function request(path: string, payload?: object) {
    const response = await fetch(`https://forms.googleapis.com/v1/forms${path}`, {
      method: payload ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: payload && JSON.stringify(payload),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok)
      throw new Error(
        'Google Forms could not complete the request. Check your account permissions and Forms API configuration.',
      );
    return response.json();
  }
  // Create an unpublished form so the client can never see a partially populated survey.
  const { formId } = await request('?unpublished=true', { info: { title: draft.title.trim() } });
  const id = encodeURIComponent(formId);
  const editUrl = `https://docs.google.com/forms/d/${id}/edit`;
  try {
    const batch = await request(`/${id}:batchUpdate`, { requests: formRequests(draft) });
    await request(`/${id}:setPublishSettings`, {
      publishSettings: { publishState: { isPublished: true, isAcceptingResponses: true } },
      updateMask: 'publishState',
    });
    const { responderUri } = await request(`/${id}`);
    if (!responderUri) throw new Error();
    return {
      editUrl,
      responseUrl: responderUri,
      snapshot: JSON.stringify(draft),
      questionIds: createdQuestionIds(batch?.replies, draft.questions.length),
    };
  } catch {
    throw new IncompleteForm(editUrl);
  }
}

const responsePage = z.object({
  responses: z.array(z.unknown()).max(50).default([]),
  nextPageToken: z.string().max(4096).optional(),
});

// Called only on an explicit import. Return a bounded preview, never the Google
// payload, respondent identities, credentials or page tokens.
export async function loadResponses(p: Project, token: string, signal: AbortSignal) {
  const saved = publishedQuestions(p.googleForm);
  if (!saved) throw new Error('The published form details are missing or invalid.');
  const url = `https://forms.googleapis.com/v1/forms/${saved.id}`;
  async function read(path: string): Promise<unknown> {
    let response: Response;
    try {
      response = await fetch(url + path, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
      });
    } catch {
      throw new Error('Could not reach Google Forms. Check your connection and try again.');
    }
    if ([401, 403, 404].includes(response.status))
      throw new Error(
        'Check that the form still exists, the Forms API is enabled and you signed in with the account that created it.',
      );
    if (!response.ok) throw new Error('Google Forms is unavailable. Please try again later.');
    try {
      return await response.json();
    } catch {
      throw new Error('Could not read Google Forms data. Try again or review in Google Forms.');
    }
  }

  const form = await read('?fields=formId,responderUri,items(title,description,questionItem)');
  const matches = matchQuestions(p, saved, form);
  if (!matches.size)
    throw new Error(
      'No unchanged questions match open findings. Review responses in Google Forms.',
    );

  const query = new URLSearchParams({
    fields: 'nextPageToken,responses(lastSubmittedTime,createTime,answers)',
    pageSize: '50',
  });
  const submissions: Submission[] = [];
  let skipped = 0;
  let more = false;
  for (let page = 0; page < 5; page++) {
    const result = responsePage.safeParse(await read(`/responses?${query}`));
    if (!result.success)
      throw new Error('Unexpected Google Forms data. Review responses in Google Forms.');
    for (const data of result.data.responses) {
      const submission = previewSubmission(data, matches);
      if (submission?.notes.length) submissions.push(submission);
      else skipped++;
    }
    const next = result.data.nextPageToken;
    more = !!next;
    if (!next) break;
    query.set('pageToken', next);
  }
  submissions.sort((a, b) => Date.parse(b.submitted) - Date.parse(a.submitted));
  return { submissions, skipped, more, matched: matches.size };
}

// A no-configuration route for a developer with a Google account. Only the
// approved client-facing fields are embedded, as data rather than program text.
export function appsScript(draft: FormDraft) {
  const error = formError(draft);
  if (error) throw new Error(error);
  const data = JSON.stringify({
    title: draft.title,
    questions: draft.questions.map(({ prompt, choices, required }) => ({
      prompt,
      choices,
      required,
    })),
  });
  return `function createBriefReadyForm() {
  const draft = JSON.parse(${JSON.stringify(data)});
  const form = FormApp.create(draft.title, false);
  for (const q of draft.questions) {
    const item = q.choices.length
      ? form.addMultipleChoiceItem().setChoiceValues(q.choices)
      : form.addTextItem();
    item.setTitle(q.prompt).setRequired(q.required);
  }
  form.setPublished(true);
  form.setAcceptingResponses(true);
  console.log('Client link: ' + form.getPublishedUrl());
  console.log('Edit form: ' + form.getEditUrl());
}`;
}
