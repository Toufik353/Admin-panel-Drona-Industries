import { ArrowLeft } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Card, ErrorState, PageHeader, Spinner, useToast } from '../../components/ui';
import { ApiError, api, errorMessage } from '../../lib/api';
import { EMPTY_DEALER, validateDealer } from '../../lib/constants';
import { useDocumentTitle, useFetch } from '../../lib/hooks';
import type { Dealer, DealerFormValues, Facets } from '../../lib/types';
import { AssignedAdminField, BusinessFields, type DealerErrors, NotesFields, PersonalFields } from './DealerFields';

const toForm = (d: Dealer): DealerFormValues =>
  Object.fromEntries(Object.keys(EMPTY_DEALER).map((k) => [k, (d as unknown as Record<string, string | null>)[k] ?? ''])) as unknown as DealerFormValues;

export function DealerEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const dealer = useFetch(() => api<{ dealer: Dealer }>(`/admin/dealers/${id}`), [id]);
  const facets = useFetch(() => api<Facets>('/admin/dealers/facets'), []);
  const [values, setValues] = useState<DealerFormValues | null>(null);
  const [errors, setErrors] = useState<DealerErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useDocumentTitle(dealer.data ? `Edit ${dealer.data.dealer.businessName}` : 'Edit dealer');

  useEffect(() => {
    if (dealer.data && !values) setValues(toForm(dealer.data.dealer));
  }, [dealer.data, values]);

  if (dealer.error && !dealer.data) return <ErrorState message={dealer.error} onRetry={dealer.reload} />;
  if (!dealer.data || !values) return <Spinner />;
  const original = dealer.data.dealer;

  const onChange = (field: keyof DealerFormValues, value: string) => {
    setValues((v) => (v ? { ...v, [field]: value } : v));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };
  const fieldProps = { values, errors, onChange, facets: facets.data };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateDealer(values);
    setErrors(found);
    if (Object.keys(found).length) return setError('Please correct the highlighted fields.');
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ changed: boolean }>(`/admin/dealers/${id}`, { method: 'PUT', body: values });
      toast('success', res.changed ? 'Dealer details saved.' : 'Nothing changed.');
      navigate(`/dealers/${id}`);
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <PageHeader
        back={<Link className="crumb" to={`/dealers/${id}`}><ArrowLeft /> {original.businessName}</Link>}
        title="Edit dealer"
        subtitle={<>Dealer ID <span className="mono">{original.dealerCode}</span>. Changes apply to the dealer app straight away and are recorded in the audit trail.</>}
        actions={
          <>
            <Button onClick={() => navigate(`/dealers/${id}`)} disabled={busy}>Cancel</Button>
            <Button type="submit" variant="primary" loading={busy}>Save changes</Button>
          </>
        }
      />
      <div className="stack">
        {error && <Alert>{error}</Alert>}
        <Card title="Personal information"><PersonalFields {...fieldProps} /></Card>
        <Card title="Business information"><BusinessFields {...fieldProps} /></Card>
        <Card title="Account"><div className="form-grid"><AssignedAdminField {...fieldProps} /></div></Card>
        <Card title="Additional information"><NotesFields {...fieldProps} /></Card>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <Button onClick={() => navigate(`/dealers/${id}`)} disabled={busy}>Cancel</Button>
          <Button type="submit" variant="primary" loading={busy}>Save changes</Button>
        </div>
      </div>
    </form>
  );
}
