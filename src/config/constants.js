export const ROLES = {
  STUDENT: 'student',
  KIOSK: 'kiosk',
  REGISTRAR: 'registrar',
};

export const STUDENT_EMAIL_DOMAIN = '@uspf.edu.ph';
export const STUDENT_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@uspf\.edu\.ph$/i;

export function isValidStudentEmail(email) {
  return STUDENT_EMAIL_REGEX.test(String(email || '').trim());
}

export const ROLE_HOME = {
  [ROLES.STUDENT]: '/student',
  [ROLES.KIOSK]: '/kiosk',
  [ROLES.REGISTRAR]: '/registrar',
};

export const DOCUMENT_CATALOG = [
  {
    id: 'tor',
    name: 'Official Transcript of Records (TOR)',
    shortName: 'Official TOR',
    unitPrice: 350,
    processingNote: 'Dry-sealed official academic transcript',
  },
  {
    id: 'good-moral',
    name: 'Certificate of Good Moral Character',
    shortName: 'Good Moral',
    unitPrice: 120,
    processingNote: 'Office of Student Affairs & Registrar verified',
  },
  {
    id: 'coe',
    name: 'Certificate of Enrollment (COE)',
    shortName: 'Cert. of Enrollment',
    unitPrice: 100,
    processingNote: 'Current semester official enrollment record',
  },
  {
    id: 'diploma',
    name: 'Certified True Copy of Diploma',
    shortName: 'Diploma Copy',
    unitPrice: 500,
    processingNote: 'Archival-grade certified reproduction',
  },
];

export const PAYMENT_METHODS = [
  { id: 'GCash', label: 'GCash Instant Pay', sub: 'Instant settlement' },
  { id: 'Maya', label: 'Maya Wallet', sub: 'Instant settlement' },
  { id: 'Card', label: 'Visa / Mastercard', sub: 'Debit or Credit' },
];
