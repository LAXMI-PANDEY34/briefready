import type { FormDraft } from './model';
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
      accounts: { oauth2: { initTokenClient(options: TokenOptions): { requestAccessToken(): void } } };
    };
  }
}

// The short-lived token stays in the browser and is never stored with the project.
export function authorize() {
  return new Promise<string>((resolve, reject) => {
    if (!clientId || !window.google?.accounts?.oauth2)
      return reject(new Error('Google sign-in is unavailable. Try again or use Apps Script.'));
    window.google.accounts.oauth2
      .initTokenClient({
        client_id: clientId,
        scope: 'https://www.googleapis.com/auth/drive.file',
        callback: (data) =>
          data.access_token
            ? resolve(data.access_token)
            : reject(new Error('Google access was not granted.')),
        error_callback: () => reject(new Error('Sign-in closed or blocked. Allow popups and try again.')),
      })
      .requestAccessToken();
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

export async function createForm(draft: FormDraft, token: string) {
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
    await request(`/${id}:batchUpdate`, { requests: formRequests(draft) });
    await request(`/${id}:setPublishSettings`, {
      publishSettings: { publishState: { isPublished: true, isAcceptingResponses: true } },
      updateMask: 'publishState',
    });
    const { responderUri } = await request(`/${id}`);
    if (!responderUri) throw new Error();
    return { editUrl, responseUrl: responderUri, snapshot: JSON.stringify(draft) };
  } catch {
    throw new IncompleteForm(editUrl);
  }
}

// A no-configuration route for a developer with a Google account. Only the
// approved client-facing fields are embedded, as data rather than program text.
export function appsScript(draft: FormDraft) {
  const error = formError(draft);
  if (error) throw new Error(error);
  const data = JSON.stringify({
    title: draft.title,
    questions: draft.questions.map(({ prompt, choices, required }) => ({ prompt, choices, required })),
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
