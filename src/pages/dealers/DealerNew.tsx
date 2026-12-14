import { ArrowLeft, ArrowRight, Check, FileText, ImagePlus, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { CredentialsDialog } from '../../components/CredentialsDialog';
import { Alert, Button, PageHeader, TextField, useToast } from '../../components/ui';
import { ApiError, api, errorMessage } from '../../lib/api';
import { EMPTY_DEALER, SECTION_FIELDS, validateDealer } from '../../lib/constants';
import { formatBytes, formatDate, initials } from '../../lib/format';
import { useDocumentTitle, useFetch } from '../../lib/hooks';
import type { Credentials, Dealer, DealerFormValues, Facets } from '../../lib/types';
import { AssignedAdminField, BusinessFields, type DealerErrors, NotesFields, PersonalFields } from './DealerFields';

const STEPS = ['Personal', 'Business', 'Account', 'Additional', 'Review'];
const DOC_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const IMAGE_TYPES = DOC_TYPES.slice(1);
const MAX_DOC = 10 * 1024 * 1024;
const MAX_PHOTO = 3 * 1024 * 1024;

interface QueuedFile { file: File; kind: 'document' | 'attachment'; label: string }
type CredentialMode = 'invite' | 'temporary_password';

// Which step owns each field, so a server-side error can send the user to the right place.
const stepOfField = (field: string) =>
  (SECTION_FIELDS.personal as string[]).includes(field) ? 0 : (SECTION_FIELDS.business as string[]).includes(field) ? 1 : field === 'assignedAdminId' ? 2 : 3;

export function DealerNewPage() {
  useDocumentTitle('Add new dealer');
  const navigate = useNavigate();
  const toast = useToast();
  const { admin } = useAuth();
  const facets = useFetch(() => api<Facets>('/admin/dealers/facets'), []);

  const [step, setStep] = useState(0);
  const [values, setValues] = useState<DealerFormValues>({ ...EMPTY_DEALER, assignedAdminId: admin?.id ?? '' });
  const [errors, setErrors] = useState<DealerErrors>({});
  const [mode, setMode] = useState<CredentialMode>('invite');
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [files, setFiles] = useState<QueuedFile[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{ dealer: Dealer; credentials: Credentials; warnings: string[] } | null>(null);
  const stepChangedAt = useRef(0);
  useEffect(() => {
    stepChangedAt.current = Date.now();
  }, [step]);
  const photoInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!photo) return setPhotoUrl(null);
    const url = URL.createObjectURL(photo);
    setPhotoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  // Warn before leaving with unsaved input.
  const dirty = !created && (Object.entries(values).some(([k, v]) => v !== (EMPTY_DEALER as unknown as Record<string, string>)[k] && k !== 'assignedAdminId') || files.length > 0 || !!photo);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const onChange = (field: keyof DealerFormValues, value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };
  const fieldProps = { values, errors, onChange, facets: facets.data };

  /** Validates the current step; steps with identity fields also check for an existing dealer. */
  const next = async () => {
    setError(null);
    if (step <= 1) {
      const section = step === 0 ? SECTION_FIELDS.personal : SECTION_FIELDS.business;
      const found: DealerErrors = validateDealer(values, section);
      if (!Object.keys(found).length) {
        setBusy(true);
        try {
          const body = step === 0 ? { mobile: values.mobile.trim(), email: values.email.trim() } : values.gstNumber.trim() ? { gstNumber: values.gstNumber.trim() } : null;
          if (body) Object.assign(found, (await api<{ fields: DealerErrors }>('/admin/dealers/check-duplicate', { method: 'POST', body })).fields);
        } catch (err) {
          setError(errorMessage(err));
          return;
        } finally {
          setBusy(false);
        }
      }
      setErrors(found);
      if (Object.keys(found).length) return;
    }
    setStep((s) => s + 1);
  };

  const pickPhoto = (file?: File) => {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return setFileError('The photo must be a JPG, PNG or WebP image.');
    if (file.size > MAX_PHOTO) return setFileError('The photo must be 3 MB or smaller.');
    setFileError(null);
    setPhoto(file);
  };

  const addFiles = (list: FileList | null) => {
    const accepted: QueuedFile[] = [];
    let problem: string | null = null;
    for (const file of Array.from(list ?? [])) {
      if (!DOC_TYPES.includes(file.type)) problem = `${file.name}: only PDF, JPG, PNG or WebP files are accepted.`;
      else if (file.size > MAX_DOC) problem = `${file.name}: files must be 10 MB or smaller.`;
      else accepted.push({ file, kind: 'document', label: '' });
    }
    setFileError(problem);
    setFiles((f) => [...f, ...accepted]);
    if (fileInput.current) fileInput.current.value = '';
  };

  const submit = async () => {
    // "Continue" and "Create" sit in the same spot; ignore the second half of a double-click.
    if (Date.now() - stepChangedAt.current < 500) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ dealer: Dealer; credentials: Credentials }>('/admin/dealers', {
        method: 'POST',
        body: { ...values, credentialMode: mode },
      });
      // The account exists now; uploads that fail are reported but do not undo it.
      const warnings: string[] = [];
      if (photo) {
        const form = new FormData();
        form.append('file', photo);
        await api(`/admin/dealers/${res.dealer.id}/photo`, { method: 'PUT', form }).catch((e) => warnings.push(`Profile photo: ${errorMessage(e)}`));
      }
      for (const q of files) {
        const form = new FormData();
        form.append('file', q.file);
        form.append('kind', q.kind);
        if (q.label.trim()) form.append('label', q.label.trim());
        await api(`/admin/dealers/${res.dealer.id}/documents`, { method: 'POST', form }).catch((e) => warnings.push(`${q.file.name}: ${errorMessage(e)}`));
      }
      setCreated({ ...res, warnings });
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        setErrors(err.fields);
        setStep(Math.min(...Object.keys(err.fields).map(stepOfField)));
      }
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const adminName = facets.data?.admins.find((a) => a.id === values.assignedAdminId)?.name ?? admin?.name;

  return (
    <>
      <PageHeader
        back={<Link className="crumb" to="/dealers"><ArrowLeft /> Dealers</Link>}
        title="Add new dealer"
        subtitle="Create an account the dealer will use to sign in to the dealer app."
      />

      <div className="card">
        <ol className="steps" style={{ listStyle: 'none', margin: 0 }} aria-label="Progress">
          {STEPS.map((label, i) => (
            <li key={label} style={{ display: 'contents' }}>
              <button
                type="button"
                className={`step ${i === step ? 'current' : i < step ? 'done' : ''}`}
                aria-current={i === step ? 'step' : undefined}
                disabled={i >= step}
                onClick={() => setStep(i)}
              >
                <span className="n">{i < step ? <Check /> : i + 1}</span>
                <span className="t">{label}</span>
              </button>
            </li>
          ))}
        </ol>

        <div className="card-body">
          {error && <div style={{ marginBottom: 16 }}><Alert>{error}</Alert></div>}

          {step === 0 && (
            <>
              <h2 className="section-title">Personal information</h2>
              <p className="section-sub">Who the dealer is and how to reach them.</p>
              <PersonalFields {...fieldProps} />
              <div style={{ marginTop: 18 }}>
                <div className="label">Profile photograph <span className="faint" style={{ fontWeight: 400 }}>(optional)</span></div>
                <div className="row" style={{ marginTop: 8 }}>
                  <span className="avatar lg">{photoUrl ? <img src={photoUrl} alt="Selected profile" /> : initials(values.businessName || values.fullName || '?')}</span>
                  <input ref={photoInput} type="file" accept={IMAGE_TYPES.join(',')} hidden onChange={(e) => pickPhoto(e.target.files?.[0])} />
                  <Button icon={<ImagePlus />} onClick={() => photoInput.current?.click()}>{photo ? 'Change photo' : 'Choose photo'}</Button>
                  {photo && <Button variant="ghost" icon={<Trash2 />} onClick={() => setPhoto(null)}>Remove</Button>}
                </div>
                <p className="small faint" style={{ marginTop: 6 }}>JPG, PNG or WebP, up to 3 MB.</p>
                {fileError && <p className="small" style={{ color: 'var(--danger)' }}>{fileError}</p>}
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <h2 className="section-title">Business information</h2>
              <p className="section-sub">Details of the dealership.</p>
              <BusinessFields {...fieldProps} />
            </>
          )}

          {step === 2 && (
            <>
              <h2 className="section-title">Account information</h2>
              <p className="section-sub">How the dealer signs in to the dealer app.</p>
              <div className="form-grid">
                <TextField label="Dealer ID" value="Generated when the account is created" readOnly />
                <TextField label="Account creation date" value={formatDate(new Date().toISOString())} readOnly />
                <TextField label="Login email" value={values.email} readOnly />
                <TextField label="Login mobile number" value={values.mobile} readOnly />
                <AssignedAdminField {...fieldProps} />
                <TextField label="Account status after creation" value={mode === 'invite' ? 'Pending, until the invitation is accepted' : 'Active'} readOnly />
              </div>
              <fieldset style={{ border: 0, padding: 0, margin: '20px 0 0' }}>
                <legend className="label" style={{ marginBottom: 8, padding: 0 }}>How should the dealer get access?</legend>
                <div className="stack" style={{ gap: 10 }}>
                  <label className="choice">
                    <input type="radio" name="mode" checked={mode === 'invite'} onChange={() => setMode('invite')} />
                    <div>
                      <b>Secure invitation link (recommended)</b>
                      <span>The dealer opens a single-use link, valid for 72 hours, and chooses their own password. Nobody else ever sees it.</span>
                    </div>
                  </label>
                  <label className="choice">
                    <input type="radio" name="mode" checked={mode === 'temporary_password'} onChange={() => setMode('temporary_password')} />
                    <div>
                      <b>Temporary password</b>
                      <span>A random password is generated and shown to you once. The account is active straight away and the dealer must change the password at first sign-in.</span>
                    </div>
                  </label>
                </div>
              </fieldset>
            </>
          )}

          {step === 3 && (
            <>
              <h2 className="section-title">Additional information</h2>
              <p className="section-sub">Notes and supporting documents. Everything here is optional.</p>
              <NotesFields {...fieldProps} />
              <div style={{ marginTop: 18 }}>
                <div className="label" style={{ marginBottom: 8 }}>Documents and attachments</div>
                <div className="dropzone">
                  <input ref={fileInput} type="file" multiple accept={DOC_TYPES.join(',')} hidden onChange={(e) => addFiles(e.target.files)} />
                  <Button icon={<Upload />} onClick={() => fileInput.current?.click()}>Choose files</Button>
                  <p className="small" style={{ marginTop: 8 }}>GST certificate, registration proof, ID and similar. PDF, JPG, PNG or WebP, up to 10 MB each.</p>
                </div>
                {fileError && <p className="small" style={{ color: 'var(--danger)', marginTop: 6 }}>{fileError}</p>}
                <div className="stack" style={{ gap: 8, marginTop: 10 }}>
                  {files.map((q, i) => (
                    <div className="file-row" key={`${q.file.name}-${i}`}>
                      <span className="fi"><FileText /></span>
                      <div className="grow">
                        <div className="cell-main" style={{ overflowWrap: 'anywhere' }}>{q.file.name}</div>
                        <div className="cell-sub">{formatBytes(q.file.size)}</div>
                      </div>
                      <input className="input" style={{ maxWidth: 190 }} placeholder="Label (optional)" aria-label={`Label for ${q.file.name}`} maxLength={120} value={q.label}
                        onChange={(e) => setFiles((f) => f.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                      <select className="select" style={{ width: 140 }} aria-label={`Type of ${q.file.name}`} value={q.kind}
                        onChange={(e) => setFiles((f) => f.map((x, j) => (j === i ? { ...x, kind: e.target.value as QueuedFile['kind'] } : x)))}>
                        <option value="document">Document</option>
                        <option value="attachment">Attachment</option>
                      </select>
                      <Button variant="ghost" size="sm" icon={<Trash2 />} aria-label={`Remove ${q.file.name}`} onClick={() => setFiles((f) => f.filter((_, j) => j !== i))} />
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <h2 className="section-title">Review and create</h2>
              <p className="section-sub">Check the details. You can go back to any step to change them.</p>
              <div className="stack">
                <ReviewBlock title="Personal" onEdit={() => setStep(0)} rows={[
                  ['Dealer name', values.fullName], ['Contact person', values.contactPerson], ['Mobile', values.mobile], ['Email', values.email],
                  ['Profile photo', photo ? photo.name : 'None'],
                ]} />
                <ReviewBlock title="Business" onEdit={() => setStep(1)} rows={[
                  ['Business name', values.businessName], ['Business type', values.businessType], ['Registration no.', values.registrationNumber || '—'],
                  ['GST no.', values.gstNumber.toUpperCase() || '—'], ['Address', `${values.address}, ${values.city}, ${values.state} ${values.pinCode}, ${values.country}`],
                ]} />
                <ReviewBlock title="Account" onEdit={() => setStep(2)} rows={[
                  ['Dealer ID', 'Generated on creation'], ['Access', mode === 'invite' ? 'Invitation link' : 'Temporary password'],
                  ['Status after creation', mode === 'invite' ? 'Pending' : 'Active'], ['Assigned admin', adminName ?? '—'],
                ]} />
                <ReviewBlock title="Additional" onEdit={() => setStep(3)} rows={[
                  ['Notes', values.notes || '—'], ['Internal remarks', values.internalRemarks || '—'],
                  ['Files', files.length ? files.map((f) => f.file.name).join(', ') : 'None'],
                ]} />
              </div>
            </>
          )}
        </div>

        <div className="wizard-foot">
          <Button onClick={() => (step === 0 ? navigate('/dealers') : setStep(step - 1))} disabled={busy}>{step === 0 ? 'Cancel' : 'Back'}</Button>
          {step < STEPS.length - 1 ? (
            <Button variant="primary" onClick={next} loading={busy}>Continue <ArrowRight /></Button>
          ) : (
            <Button variant="primary" onClick={submit} loading={busy} icon={<Check />}>Create dealer account</Button>
          )}
        </div>
      </div>

      {created && (
        <CredentialsDialog
          credentials={created.credentials}
          recipient={created.dealer.contactPerson}
          loginId={created.dealer.email}
          doneLabel="Go to dealer profile"
          onClose={() => {
            toast('success', `${created.dealer.businessName} was created as ${created.dealer.dealerCode}.`);
            for (const w of created.warnings) toast('error', `Upload failed. ${w}`);
            navigate(`/dealers/${created.dealer.id}`, { replace: true });
          }}
        />
      )}
    </>
  );
}

function ReviewBlock({ title, rows, onEdit }: { title: string; rows: [string, string][]; onEdit: () => void }) {
  return (
    <section>
      <div className="row between" style={{ marginBottom: 8 }}>
        <h3 style={{ fontSize: 13.5, fontWeight: 650 }}>{title}</h3>
        <Button variant="ghost" size="sm" onClick={onEdit}>Edit</Button>
      </div>
      <dl className="dl" style={{ margin: 0, padding: 14, border: '1px solid var(--border)', borderRadius: 8 }}>
        {rows.map(([k, v]) => (
          <div key={k} className={v.length > 60 ? 'full' : ''}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
