import { useState } from 'react';
import type { Project, ReviewAccess } from '@/lib/model';

export default function ReviewLinks({
  project,
  revoke,
  revoking,
  error,
  detach,
}: {
  project: Project;
  revoke: (access: ReviewAccess) => void;
  revoking: string;
  error: string;
  detach: () => void;
}) {
  const [confirm, setConfirm] = useState('');
  const links = [
    ...(project.reviewAccess ? [project.reviewAccess] : []),
    ...(project.priorReviews || []),
  ];
  return (
    <div>
      <p className="muted mb-4">
        Each link opens a fixed copy. Revoking deletes that copy and its feedback, not your
        confirmed decisions or Google Forms.
      </p>
      {project.share && !project.reviewAccess && (
        <p className="note mb-4">
          This older link has no revocation key. Contact the site owner for removal.
        </p>
      )}
      {!project.share && !links.length && (
        <p className="note" role="status">
          No shared links left.
        </p>
      )}
      {links.map((access) => (
        <div key={access.id} className="py-3 border-t">
          <b>
            {project.share === access.id ? 'Current' : 'Previous'} review · {access.id.slice(0, 8)}
          </b>
          <p className="muted text-sm mb-3">
            {Date.parse(access.expiresAt) <= Date.now() ? 'Expired' : 'Expires'}{' '}
            {new Date(access.expiresAt).toLocaleString()}
          </p>
          {confirm === access.id ? (
            <>
              <p className="mb-2">Revoke this link permanently?</p>
              <div className="flex gap-3 flex-wrap">
                <button
                  className="btn primary"
                  disabled={!!revoking}
                  onClick={() => revoke(access)}
                >
                  {revoking ? 'Revoking…' : 'Confirm revocation'}
                </button>
                <button className="btn" disabled={!!revoking} onClick={() => setConfirm('')}>
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <button className="btn" disabled={!!revoking} onClick={() => setConfirm(access.id)}>
              Revoke link
            </button>
          )}
        </div>
      ))}
      {error && (
        <p role="alert" className="note">
          {error}
        </p>
      )}
      {project.share && (
        <div className="mt-4">
          <p className="muted text-sm mb-2">
            To share updated questions, disconnect this review and use Share again. This removes the
            comparison here but leaves the old link accessible until expiry or revocation.
          </p>
          <button className="link" disabled={!!revoking} onClick={detach}>
            Disconnect current review
          </button>
        </div>
      )}
    </div>
  );
}
