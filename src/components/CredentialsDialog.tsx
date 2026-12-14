import { formatDateTime } from '../lib/format';
import type { Credentials } from '../lib/types';
import { Alert, Button, CopyBox, Modal } from './ui';

/**
 * Shows an invitation link, reset link or temporary password exactly once.
 * The server stores only a hash, so this cannot be shown again after closing.
 */
export function CredentialsDialog({
  credentials, recipient, loginId, onClose, doneLabel = 'Done',
}: { credentials: Credentials; recipient: string; loginId?: string; onClose: () => void; doneLabel?: string }) {
  const isLink = credentials.mode !== 'temporary_password';
  const title =
    credentials.mode === 'invite' ? 'Invitation ready' : credentials.mode === 'reset_link' ? 'Password reset link ready' : 'Temporary password ready';

  return (
    <Modal title={title} onClose={onClose} wide footer={<Button variant="primary" onClick={onClose}>{doneLabel}</Button>}>
      <div className="stack" style={{ gap: 14, paddingBottom: 6 }}>
        {isLink ? (
          <>
            {credentials.emailed ? (
              <Alert kind="success">The link was emailed to {recipient}. You can also copy it below.</Alert>
            ) : (
              <Alert kind="warn">
                Email delivery is not configured on the server, so this link was <b>not</b> emailed. Copy it and send it to {recipient} yourself.
              </Alert>
            )}
            <div>
              <div className="label" style={{ marginBottom: 6 }}>
                {credentials.mode === 'invite' ? 'Set-password link' : 'Reset link'}
              </div>
              <CopyBox value={credentials.link} label="Link" />
              <p className="small muted" style={{ marginTop: 6 }}>
                Works once and expires on {formatDateTime(credentials.expiresAt)}.
              </p>
            </div>
          </>
        ) : (
          <>
            <Alert kind="warn">Share this password with {recipient} over a private channel. It is shown only once.</Alert>
            {loginId && (
              <div>
                <div className="label" style={{ marginBottom: 6 }}>Login ID</div>
                <CopyBox value={loginId} label="Login ID" />
              </div>
            )}
            <div>
              <div className="label" style={{ marginBottom: 6 }}>Temporary password</div>
              <CopyBox value={credentials.temporaryPassword} label="Temporary password" />
              <p className="small muted" style={{ marginTop: 6 }}>
                The dealer must choose a new password after the first sign-in.
              </p>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
