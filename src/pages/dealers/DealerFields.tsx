import { SelectField, TextAreaField, TextField } from '../../components/ui';
import { INDIAN_STATES } from '../../lib/constants';
import type { DealerFormValues, Facets } from '../../lib/types';

export type DealerErrors = Partial<Record<keyof DealerFormValues, string>>;

interface Props {
  values: DealerFormValues;
  errors: DealerErrors;
  onChange: (field: keyof DealerFormValues, value: string) => void;
  facets?: Facets | null;
}

const bind = ({ values, errors, onChange }: Props, field: keyof DealerFormValues) => ({
  value: values[field],
  error: errors[field],
  onChange: (e: { target: { value: string } }) => onChange(field, e.target.value),
});

export function PersonalFields(props: Props) {
  return (
    <div className="form-grid">
      <TextField label="Dealer full name" autoComplete="off" maxLength={120} {...bind(props, 'fullName')} />
      <TextField label="Contact person name" autoComplete="off" maxLength={120} hint="Who the company speaks to day to day." {...bind(props, 'contactPerson')} />
      <TextField label="Mobile number" inputMode="tel" autoComplete="off" maxLength={16} hint="Used as a login ID in the dealer app." {...bind(props, 'mobile')} />
      <TextField label="Email address" type="email" autoComplete="off" maxLength={200} hint="Used as a login ID and for the invitation." {...bind(props, 'email')} />
    </div>
  );
}

export function BusinessFields(props: Props) {
  const india = props.values.country.trim().toLowerCase() === 'india';
  const types = props.facets?.businessTypes ?? [];
  return (
    <div className="form-grid">
      <TextField label="Dealer / business name" maxLength={160} {...bind(props, 'businessName')} />
      <SelectField label="Business type" {...bind(props, 'businessType')}>
        <option value="">Select…</option>
        {types.map((t) => <option key={t}>{t}</option>)}
      </SelectField>
      <TextField label="Business registration number" optional maxLength={40} {...bind(props, 'registrationNumber')} />
      <TextField label="GST number" optional maxLength={15} placeholder="e.g. 07ABCDE1234F1Z5" style={{ textTransform: 'uppercase' }} {...bind(props, 'gstNumber')} />
      <TextAreaField label="Business address" className="full" maxLength={300} rows={2} {...bind(props, 'address')} />
      <TextField label="City" maxLength={80} {...bind(props, 'city')} />
      {india ? (
        <SelectField label="State" {...bind(props, 'state')}>
          <option value="">Select…</option>
          {INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
        </SelectField>
      ) : (
        <TextField label="State / province" maxLength={80} {...bind(props, 'state')} />
      )}
      <TextField label={india ? 'PIN code' : 'Postal code'} inputMode="numeric" maxLength={10} {...bind(props, 'pinCode')} />
      <TextField label="Country" maxLength={80} {...bind(props, 'country')} />
    </div>
  );
}

export function AssignedAdminField(props: Props) {
  return (
    <SelectField label="Assigned owner / admin" hint="Responsible for this dealer. Defaults to you." {...bind(props, 'assignedAdminId')}>
      {(props.facets?.admins ?? []).map((a) => (
        <option key={a.id} value={a.id}>{a.name} ({a.role})</option>
      ))}
    </SelectField>
  );
}

export function NotesFields(props: Props) {
  return (
    <div className="form-grid">
      <TextAreaField label="Dealer notes" optional className="full" maxLength={2000} rows={3} hint="General information about this dealer." {...bind(props, 'notes')} />
      <TextAreaField label="Internal admin remarks" optional className="full" maxLength={2000} rows={3} hint="Visible only in this portal, never to the dealer." {...bind(props, 'internalRemarks')} />
    </div>
  );
}
