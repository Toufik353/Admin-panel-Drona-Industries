import { useState } from 'react';
import { Alert, Button, Modal, TextAreaField, useToast } from '../../components/ui';
import { ApiError, api, errorMessage } from '../../lib/api';
import { STATUS_LABEL } from '../../lib/constants';
import type { Dealer, DealerStatus } from '../../lib/types';

const COPY: Record<'active' | 'inactive' | 'suspended', { title: string; verb: string; body: (d: Dealer) => string }> = {
  active: {
    title: 'Activate dealer',
    verb: 'Activate',
    body: (d) =>
      d.hasPassword
        ? `${d.businessName} will be able to sign in to the dealer app again.`
        : `${d.businessName} has not set a password yet, so the account will return to Pending until an invitation is accepted.`,
  },
  inactive: {
    title: 'Deactivate dealer',
    verb: 'Deactivate',
    body: (d) => `${d.businessName} will be signed out of the dealer app on every device and will not be able to sign in until reactivated. Their data is kept.`,
  },
  suspended: {
    title: 'Suspend dealer',
    verb: 'Suspend',
    body: (d) => `${d.businessName} will be signed out of the dealer app immediately and blocked from signing in. Outstanding invitation and reset links stop working.`,
  },
};

/** Confirmation for activate / deactivate / suspend. Suspension requires a reason, which is kept in the audit trail. */
export function StatusDialog({ dealer, to, onClose, onDone }: { dealer: Dealer; to: DealerStatus; onClose: () => void; onDone: (dealer: Dealer) => void }) {
  const toast = useToast();
  const copy = COPY[to as keyof typeof COPY];
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (to === 'suspended' && reason.trim().length < 5) return setReasonError('Give a reason of at least 5 characters.');
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ dealer: Dealer }>(`/admin/dealers/${dealer.id}/status`, {
        method: 'POST',
        body: { status: to, ...(reason.trim() ? { reason: reason.trim() } : {}) },
      });
      toast('success', `${dealer.businessName} is now ${STATUS_LABEL[res.dealer.status].toLowerCase()}.`);
      onDone(res.dealer);
    } catch (err) {
      if (err instanceof ApiError && err.fields?.reason) setReasonError(err.fields.reason);
      else setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal
      title={copy.title}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant={to === 'active' ? 'primary' : 'danger'} loading={busy} onClick={submit}>{copy.verb} dealer</Button>
        </>
      }
    >
      <div className="stack" style={{ gap: 12 }}>
        {error && <Alert>{error}</Alert>}
        <p className="muted">{copy.body(dealer)}</p>
        {to !== 'active' && (
          <TextAreaField
            label="Reason"
            optional={to !== 'suspended'}
            rows={3}
            maxLength={500}
            value={reason}
            error={reasonError}
            hint="Recorded in the audit trail."
            onChange={(e) => { setReason(e.target.value); setReasonError(undefined); }}
          />
        )}
      </div>
    </Modal>
  );
}
