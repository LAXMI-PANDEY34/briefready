'use client';

import Script from 'next/script';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Cloud, CloudDownload, CloudUpload, Download, Upload } from 'lucide-react';
import { authorize, clientId } from '@/lib/google-forms';
import {
  BackupError,
  readBackupStream,
  serializeBackup,
  type Backup,
  type BackupData,
} from '@/lib/backup';
import { previewDrive, type DrivePreview } from '@/lib/drive-backup';

type Props = BackupData & { restore: (data: BackupData) => void };
type Preview = { local: BackupData } & (
  | { action: 'push'; drive: DrivePreview }
  | { action: 'pull'; drive: DrivePreview; incoming: Backup }
  | { action: 'import'; incoming: Backup }
);

function keys(data: BackupData) {
  return data.projects
    .flatMap((p) => [p.reviewAccess, p.signoff, ...(p.priorReviews || [])])
    .flatMap((access) => (access ? [`${access.id}:${access.ownerToken}`] : []));
}

function Summary({ title, data, date }: { title: string; data: BackupData; date?: string }) {
  const projects = data.projects.filter((p) => !p.autoName || p.analysis || p.draft.trim());
  return (
    <div className="text-sm [overflow-wrap:anywhere]">
      <strong>{title}</strong>
      {date && ` · ${new Date(date).toLocaleString()}`}
      <p>
        {data.profile || 'No display name'} · Projects: {projects.length} · Templates:{' '}
        {data.templates.length} · Link keys: {keys(data).length}
      </p>
      {!!projects.length && (
        <p className="muted">
          {projects
            .slice(0, 3)
            .map((p) => p.name)
            .join(', ')}
          {projects.length > 3 && '…'}
        </p>
      )}
    </div>
  );
}

function Confirmation({
  preview,
  cancel,
  confirm,
  download,
  busy,
}: {
  preview: Preview;
  cancel: () => void;
  confirm: () => void;
  download: (data: BackupData) => void;
  busy: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const push = preview.action === 'push';
  const source = push ? preview.local : preview.incoming.data;
  const target = push ? preview.drive.backup?.data : preview.local;
  const incomingKeys = new Set(keys(source));
  const lost = target && keys(target).filter((key) => !incomingKeys.has(key)).length;
  const action = !push
    ? 'Replace this workspace'
    : target
      ? 'Replace Drive backup'
      : 'Create Drive backup';
  return (
    <div className="grid gap-3">
      <h4 ref={heading} tabIndex={-1} className="font-semibold">
        {action}?
      </h4>
      <Summary
        title={
          push ? 'From this browser' : preview.action === 'pull' ? 'From Drive' : 'From JSON file'
        }
        data={source}
        date={!push ? preview.incoming.savedAt : undefined}
      />
      {target ? (
        <>
          <Summary
            title={push ? 'Current Drive backup' : 'Current browser workspace'}
            data={target}
            date={push ? preview.drive.backup?.savedAt : undefined}
          />
          <p className="note">
            This replaces{' '}
            {push
              ? 'the entire Drive backup'
              : 'all projects, templates and the saved profile in this browser'}
            . Changes won’t merge and links won’t be revoked.
            {!!lost && (
              <strong>
                {' '}
                The new copy lacks {lost} existing revocation {lost === 1 ? 'key' : 'keys'}. Save
                the current copy first.
              </strong>
            )}
          </p>
          <button
            type="button"
            className="link justify-self-start"
            disabled={busy}
            onClick={() => download(target)}
          >
            <Download size={16} /> Download current {push ? 'Drive' : 'browser'} copy
          </button>
        </>
      ) : (
        <p>No backup found. This will create a private JSON file in My Drive.</p>
      )}
      <div className="flex gap-2 flex-wrap">
        <button type="button" className="btn" disabled={busy} onClick={cancel}>
          Cancel
        </button>
        <button type="button" className="btn primary" disabled={busy} onClick={confirm}>
          {action}
        </button>
      </div>
    </div>
  );
}

export default function WorkspaceBackup({ projects, profile, templates, restore }: Props) {
  const local = { projects, profile, templates };
  const latest = useRef(local);
  const active = useRef<AbortController | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [preview, setPreview] = useState<Preview>();
  const [driveOpen, setDriveOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  useLayoutEffect(() => {
    latest.current = { projects, profile, templates };
  }, [projects, profile, templates]);
  useLayoutEffect(() => () => active.current?.abort(), []);

  function dismiss() {
    setPreview(undefined);
    setError('');
    setMessage('');
    heading.current?.focus();
  }

  async function run(status: string, work: (signal: AbortSignal) => Promise<void>) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(status);
    setMessage('');
    setError('');
    try {
      await work(controller.signal);
    } catch (e) {
      if (!controller.signal.aborted) {
        dismiss();
        setError(
          e instanceof BackupError
            ? e.message
            : 'Transfer failed. Check the file or your connection and try again.',
        );
      }
    } finally {
      active.current = null;
      setBusy('');
    }
  }

  function download(data: BackupData) {
    setMessage('');
    setError('');
    try {
      const url = URL.createObjectURL(
        new Blob([serializeBackup(data)], { type: 'application/json' }),
      );
      const link = document.createElement('a');
      link.href = url;
      link.download = `BriefReady-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage('Download requested. Keep the JSON file private.');
    } catch (e) {
      setError(e instanceof BackupError ? e.message : 'Could not download the backup.');
    }
  }

  function drivePreview(action: 'pull' | 'push') {
    void run('Checking Google Drive…', async (signal) => {
      const token = await authorize().catch(() => {
        throw new BackupError(
          'Google access unavailable. Allow popups and sign in again, or use a JSON file.',
        );
      });
      signal.throwIfAborted();
      const drive = await previewDrive(token, signal);
      if (action === 'push') setPreview({ action, drive, local });
      else if (drive.backup) setPreview({ action, drive, local, incoming: drive.backup });
      else
        throw new BackupError(
          'No BriefReady backup here. Check the account or push from your other device first.',
        );
    });
  }

  function confirm() {
    if (!preview) return;
    void run('Checking for changes…', async (signal) => {
      // A review reply may arrive in the background while a preview is open.
      const original = preview.local;
      const checkLocal = () => {
        const current = latest.current;
        if (
          current.profile !== original.profile ||
          current.templates !== original.templates ||
          current.projects.length !== original.projects.length ||
          current.projects.some((p, i) => p !== original.projects[i])
        )
          throw new BackupError('This workspace changed. Preview again before continuing.');
      };
      checkLocal();
      if (preview.action === 'push') {
        await preview.drive.push(original, signal);
        dismiss();
        setMessage('Backup saved to Google Drive. Pull it on your other device.');
      } else {
        if (preview.action === 'pull') await preview.drive.checkVersion(signal);
        signal.throwIfAborted();
        checkLocal();
        dismiss();
        restore(preview.incoming.data);
        setMessage('Workspace restored.');
      }
    });
  }

  return (
    <section aria-label="Workspace backup" className="mt-6 pt-5 border-t grid gap-3 min-w-0">
      <h3 ref={heading} tabIndex={-1}>
        Workspace backup
      </h3>
      <p className="muted text-sm">
        Transfer your saved workspace manually. Nothing syncs automatically.
      </p>
      <p className="note">
        <strong>Keep backups private.</strong> JSON backups aren’t password-protected. They include
        private chats, notes, approvals and revocation tokens. Anyone with a copy could read client
        details, reply to reviews or revoke links. Only restore your own trusted backups.
      </p>
      {preview ? (
        <Confirmation
          preview={preview}
          cancel={dismiss}
          confirm={confirm}
          download={download}
          busy={!!busy}
        />
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn flex-1"
              disabled={!!busy}
              onClick={() => download(local)}
            >
              <Download /> Download JSON
            </button>
            <button
              type="button"
              className="btn flex-1"
              disabled={!!busy}
              onClick={() => file.current?.click()}
            >
              <Upload /> Import JSON
            </button>
            <input
              type="file"
              hidden
              ref={file}
              accept=".json,application/json"
              aria-label="Choose workspace JSON"
              onChange={(event) => {
                const selected = event.target.files?.[0];
                event.target.value = '';
                if (!selected) return;
                void run('Reading JSON…', async (signal) => {
                  const incoming = await readBackupStream(selected.stream(), selected.size);
                  signal.throwIfAborted();
                  setPreview({ action: 'import', incoming, local });
                });
              }}
            />
          </div>
          {clientId ? (
            <button
              type="button"
              className="link justify-self-start"
              disabled={!!busy}
              aria-expanded={driveOpen}
              onClick={() => setDriveOpen(!driveOpen)}
            >
              <Cloud size={18} /> {driveOpen ? 'Hide Google Drive' : 'Use Google Drive'}
            </button>
          ) : (
            <p className="muted text-sm">
              Google Drive isn’t configured. JSON transfer needs no account.
            </p>
          )}
          {driveOpen && (
            <>
              <Script
                src="https://accounts.google.com/gsi/client"
                onReady={() => setLoaded(true)}
                onError={() => setError('Google sign-in couldn’t load. Use a JSON file instead.')}
              />
              <p className="muted text-sm">
                Sign in with the same account on each device. Push to save one private file in My
                Drive, or pull to restore it. Preview before replacing either copy. Don’t push from
                two devices at once.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn flex-1"
                  disabled={!!busy || !loaded}
                  onClick={() => drivePreview('push')}
                >
                  <CloudUpload /> Push to Drive
                </button>
                <button
                  type="button"
                  className="btn flex-1"
                  disabled={!!busy || !loaded}
                  onClick={() => drivePreview('pull')}
                >
                  <CloudDownload /> Pull from Drive
                </button>
              </div>
            </>
          )}
        </>
      )}
      <p className="text-sm empty:hidden" role="status">
        {busy || message}
      </p>
      {error && (
        <p className="text-sm text-red-800" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
