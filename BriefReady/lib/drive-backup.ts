import { z } from 'zod';
import {
  BackupError,
  checkBackupSize,
  readBackupStream,
  serializeBackup,
  type BackupData,
} from './backup';

const files = 'https://www.googleapis.com/drive/v3/files';
const uploads = 'https://www.googleapis.com/upload/drive/v3/files';
const mimeType = 'application/json';
const appProperties = { briefready: 'workspace' };
const metadata = { name: 'BriefReady workspace.json', mimeType, appProperties };
const fields = 'id,version,size,mimeType,appProperties,ownedByMe,shared,trashed';
const privateFile = z.object({
  id: z.string().regex(/^[\w-]{1,256}$/),
  version: z.string().regex(/^\d+$/),
  size: z.string().regex(/^\d+$/),
  mimeType: z.literal(mimeType),
  appProperties: z.object({ briefready: z.literal(appProperties.briefready) }),
  ownedByMe: z.literal(true),
  shared: z.literal(false),
  trashed: z.literal(false),
});
const listing = z.object({
  files: z.array(z.unknown()),
  nextPageToken: z.string().optional(),
  incompleteSearch: z.boolean().optional(),
});

async function request(token: string, url: string, signal: AbortSignal, options?: RequestInit) {
  signal.throwIfAborted();
  const response = await fetch(url, {
    ...options,
    headers: { ...options?.headers, Authorization: `Bearer ${token}` },
    signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
  }).catch(() => {
    throw new BackupError('Could not reach Google Drive. Check the backup before retrying.');
  });
  if (response.status === 412) throw new BackupError('The Drive backup changed. Preview it again.');
  if (response.status === 401) throw new BackupError('Google access expired. Sign in again.');
  if (response.status === 403)
    throw new BackupError(
      'Drive access denied. Check account permissions and Google Drive API setup.',
    );
  if (!response.ok)
    throw new BackupError('Drive request failed. Check the backup before retrying.');
  return response;
}

async function findFile(token: string, signal: AbortSignal) {
  // An app-private property, not a filename, identifies the backup even after a rename.
  const params = new URLSearchParams({
    q: `trashed = false and appProperties has { key='briefready' and value='${appProperties.briefready}' }`,
    spaces: 'drive',
    pageSize: '2',
    fields: `nextPageToken,incompleteSearch,files(${fields})`,
  });
  const response = await request(token, `${files}?${params}`, signal);
  const result = listing.safeParse(await response.json().catch(() => null));
  if (!result.success) throw new BackupError('Could not verify the Drive search. Try again.');
  const list = result.data;
  if (list.incompleteSearch || list.nextPageToken || list.files.length > 1)
    throw new BackupError(
      'Drive search was incomplete or found multiple backups. Keep one BriefReady backup and retry.',
    );
  return list.files.length ? verifiedFile(list.files[0]) : null;
}

function verifiedFile(raw: unknown) {
  const result = privateFile.safeParse(raw);
  if (!result.success)
    throw new BackupError(
      'Cannot verify a private JSON backup. Make sure you own the file and it isn’t shared.',
    );
  checkBackupSize(Number(result.data.size));
  return result.data;
}

async function readFile(token: string, file: z.infer<typeof privateFile>, signal: AbortSignal) {
  const response = await request(token, `${files}/${file.id}?alt=media`, signal);
  return readBackupStream(response.body, Number(file.size));
}

// The temporary OAuth token lives only in the pending operation. Neither preview nor
// confirmation depends on a cached file ID, a second sign-in, or a persistent account.
export async function previewDrive(token: string, signal: AbortSignal) {
  const file = await findFile(token, signal);
  const backup = file && (await readFile(token, file, signal));

  async function checkVersion(signal: AbortSignal) {
    const latest = await findFile(token, signal);
    if (latest?.id !== file?.id || latest?.version !== file?.version)
      throw new BackupError('The Drive backup changed. Preview it again before continuing.');
  }

  async function push(data: BackupData, signal: AbortSignal) {
    const json = serializeBackup(data);
    await checkVersion(signal);
    if (file) {
      await request(token, `${uploads}/${file.id}?uploadType=media`, signal, {
        method: 'PATCH',
        headers: { 'Content-Type': mimeType },
        body: json,
      });
      return;
    }
    // Create content and metadata together in My Drive, with no permission changes.
    const boundary = crypto.randomUUID();
    const body =
      [JSON.stringify(metadata), json]
        .map(
          (part) => `--${boundary}\r\nContent-Type: ${mimeType}; charset=UTF-8\r\n\r\n${part}\r\n`,
        )
        .join('') + `--${boundary}--\r\n`;
    const created = await request(
      token,
      `${uploads}?uploadType=multipart&ignoreDefaultVisibility=true&fields=${fields}`,
      signal,
      {
        method: 'POST',
        headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
        body,
      },
    );
    verifiedFile(await created.json());
  }
  return { backup, checkVersion, push };
}

export type DrivePreview = Awaited<ReturnType<typeof previewDrive>>;
