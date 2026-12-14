import type { DealerFormValues, DealerStatus } from './types';

/** Change these two lines to rebrand the portal. */
export const BRAND = { company: 'Drona Industries', product: 'Dealer Admin' };

export const STATUS_LABEL: Record<DealerStatus, string> = {
  pending: 'Pending',
  active: 'Active',
  inactive: 'Inactive',
  suspended: 'Suspended',
};

export const STATUS_HELP: Record<DealerStatus, string> = {
  pending: 'Awaiting the dealer to accept the invitation',
  active: 'Can sign in to the dealer app',
  inactive: 'Sign-in switched off',
  suspended: 'Sign-in blocked by an admin',
};

export const STATUSES: DealerStatus[] = ['active', 'pending', 'inactive', 'suspended'];

export const INDIAN_STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh',
  'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra',
  'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

export const EMPTY_DEALER: DealerFormValues = {
  fullName: '', contactPerson: '', mobile: '', email: '', businessName: '', businessType: '', registrationNumber: '',
  gstNumber: '', address: '', city: '', state: '', pinCode: '', country: 'India', notes: '', internalRemarks: '',
  assignedAdminId: '',
};

const GST_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/;
type Errors = Partial<Record<keyof DealerFormValues, string>>;

const PERSONAL: (keyof DealerFormValues)[] = ['fullName', 'contactPerson', 'mobile', 'email'];
const BUSINESS: (keyof DealerFormValues)[] = [
  'businessName', 'businessType', 'registrationNumber', 'gstNumber', 'address', 'city', 'state', 'pinCode', 'country',
];
export const SECTION_FIELDS = { personal: PERSONAL, business: BUSINESS };

/** Mirrors the server's rules so most mistakes are caught before submitting. */
export function validateDealer(v: DealerFormValues, only?: (keyof DealerFormValues)[]): Errors {
  const e: Errors = {};
  const india = v.country.trim().toLowerCase() === 'india';
  const need = (k: keyof DealerFormValues, label: string, min = 2) => {
    if (!v[k].trim()) e[k] = `${label} is required.`;
    else if (v[k].trim().length < min) e[k] = `${label} must be at least ${min} characters.`;
  };
  need('fullName', 'Dealer name');
  need('contactPerson', 'Contact person');
  if (!v.mobile.trim()) e.mobile = 'Mobile number is required.';
  else if (india ? !/^[6-9]\d{9}$/.test(v.mobile.trim()) : !/^\+?\d{7,15}$/.test(v.mobile.trim())) {
    e.mobile = india ? 'Enter a 10-digit mobile number.' : 'Enter a valid phone number (7 to 15 digits).';
  }
  if (!v.email.trim()) e.email = 'Email is required.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email.trim())) e.email = 'Enter a valid email address.';
  need('businessName', 'Business name');
  if (!v.businessType) e.businessType = 'Choose a business type.';
  if (v.gstNumber.trim() && !GST_RE.test(v.gstNumber.trim().toUpperCase())) e.gstNumber = 'Enter a valid 15-character GSTIN.';
  need('address', 'Business address', 5);
  need('city', 'City');
  need('state', 'State');
  need('country', 'Country');
  if (!v.pinCode.trim()) e.pinCode = 'PIN code is required.';
  else if (india ? !/^[1-9]\d{5}$/.test(v.pinCode.trim()) : !/^[A-Za-z0-9 -]{3,10}$/.test(v.pinCode.trim())) {
    e.pinCode = india ? 'Enter a 6-digit PIN code.' : 'Enter a valid postal code.';
  }
  if (!only) return e;
  return Object.fromEntries(Object.entries(e).filter(([k]) => only.includes(k as keyof DealerFormValues)));
}

export function passwordProblem(password: string): string | null {
  if (password.length < 10) return 'Use at least 10 characters.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Include at least one letter and one number.';
  return null;
}

export const ORDER_STATUS_LABEL = {
  placed: 'Awaiting confirmation',
  confirmed: 'Confirmed',
  dispatched: 'Dispatched',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
} as const;
export const ORDER_STATUSES = ['placed', 'confirmed', 'dispatched', 'delivered', 'cancelled'] as const;
export const PAYMENT_METHOD_LABEL = {
  upi: 'UPI',
  credit: 'Dealer credit',
  bank: 'Bank transfer',
  cod: 'Cash / cheque on delivery',
} as const;
export const BENEFIT_KIND_LABEL = { gift: 'Gift', trip: 'Trip', voucher: 'Voucher' } as const;
export const REQUEST_STATUS_LABEL = { requested: 'Requested', approved: 'Approved', delivered: 'Delivered', rejected: 'Rejected' } as const;
