// Copies of the server's rules (public/scripts/userOptions.js and the web form in
// public/scripts/usersPage.js). The server checks everything again when saving.

import type { Option, User } from '@/api/types';

export const ROLES: Option[] = [
  { value: 'developer', label: 'Developer' },
  { value: 'qa-engineer', label: 'QA engineer' },
  { value: 'designer', label: 'Designer' },
  { value: 'product-manager', label: 'Product manager' },
  { value: 'support', label: 'Support' },
];

export const STATUSES: Option[] = [
  { value: 'active', label: 'Active' },
  { value: 'invited', label: 'Invited' },
  { value: 'suspended', label: 'Suspended' },
];

export const SKILLS: Option[] = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'java', label: 'Java' },
  { value: 'python', label: 'Python' },
  { value: 'sql', label: 'SQL' },
  { value: 'selenium', label: 'Selenium' },
  { value: 'playwright', label: 'Playwright' },
  { value: 'api-testing', label: 'API testing' },
];

export const ACCESS_LEVELS: Option[] = [
  { value: 'admin', label: 'Admin' },
  { value: 'viewer', label: 'Viewer' },
];

export const LIMITS = {
  minAge: 16,
  maxAge: 100,
  experienceMin: 0,
  experienceMax: 40,
  bioMaxLength: 500,
  /** What the server stores; bigger pictures are shrunk first */
  avatarMaxBytes: 200 * 1024,
  /** Pictures are shrunk to fit this many pixels, like the web form */
  avatarSize: 256,
};

/** admin (0) and srinivasaimandi (3) can't be edited or deleted */
export const PROTECTED_USER_IDS = [0, 3];
/** The built-in admin is never shown, as in the web app */
export const HIDDEN_USER_IDS = [0];

export const isProtected = (id: number) => PROTECTED_USER_IDS.includes(id);
export const isHidden = (id: number) => HIDDEN_USER_IDS.includes(id);

export const labelOf = (list: Option[], value: string) => list.find((item) => item.value === value)?.label ?? value;

// Same rule as the server (utils/userValidation.js)
export const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

const pad = (n: number) => String(n).padStart(2, '0');
export const toIsoDate = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** "2001-02-30" is not a date; only real calendar dates in YYYY-MM-DD pass */
export function parseIsoDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
}

/** Earliest and latest allowed date of birth, as YYYY-MM-DD */
export function dateOfBirthRange(today = new Date()) {
  const year = today.getFullYear();
  const latest = new Date(year - LIMITS.minAge, today.getMonth(), today.getDate());
  const earliest = new Date(year - LIMITS.maxAge, today.getMonth(), today.getDate());
  return { min: toIsoDate(earliest), max: toIsoDate(latest) };
}

/** "1994-06-15" -> "15 June 1994 (32 years old)", like the web detail page */
export function describeDate(iso: string | null): string | null {
  const date = iso ? parseIsoDate(iso) : null;
  if (!date) return null;
  const today = new Date();
  let age = today.getFullYear() - date.getFullYear();
  if (today.getMonth() < date.getMonth() || (today.getMonth() === date.getMonth() && today.getDate() < date.getDate())) age--;
  const text = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return `${text} (${age} years old)`;
}

export const yearsText = (years: number) => (years === 1 ? '1 year' : `${years} years`);

// ---------- The add / edit form ----------

export interface UserFormValues {
  name: string;
  email: string;
  username: string;
  password: string;
  role: string | null;
  country: string | null;
  status: string;
  skills: string[];
  dateOfBirth: string | null;
  experience: number;
  bio: string;
  access: string;
  twoFactor: boolean;
  avatar: string | null;
}

export type FormField = keyof UserFormValues;
export type FormErrors = Partial<Record<FormField, string>>;

export function initialValues(user?: User | null): UserFormValues {
  return {
    name: user?.name ?? '',
    email: user?.email ?? '',
    username: user?.username ?? '',
    password: '',
    role: user?.role ?? null,
    country: user?.country ?? null,
    status: user?.status ?? 'active',
    skills: user?.skills ?? [],
    dateOfBirth: user?.dateOfBirth ?? null,
    experience: Number.isInteger(user?.experience) ? user!.experience : 0,
    bio: user?.bio ?? '',
    access: user?.access ?? 'viewer',
    twoFactor: user?.twoFactor === true,
    avatar: user?.avatar ?? null,
  };
}

/**
 * The form asks for more than the API does, like the web form: role, country,
 * date of birth and at least one skill are optional in the API but required here.
 * The password is required when adding; when editing, empty keeps the current one.
 */
export function validateForm(values: UserFormValues, editing: boolean): FormErrors {
  const errors: FormErrors = {};
  const add = (field: FormField, message: string) => {
    if (!errors[field]) errors[field] = message;
  };
  if (!values.name.trim()) add('name', 'Name is required.');
  if (!values.email.trim()) add('email', 'Email is required.');
  else if (!isValidEmail(values.email.trim())) add('email', 'Enter a valid email address.');
  if (!values.username.trim()) add('username', 'Username is required.');
  if (!editing && !values.password.trim()) add('password', 'Password is required.');
  if (!values.role) add('role', 'Choose a role.');
  if (!values.country) add('country', 'Choose a country.');
  if (!values.dateOfBirth) add('dateOfBirth', 'Enter a date of birth.');
  else {
    const range = dateOfBirthRange();
    if (!parseIsoDate(values.dateOfBirth)) add('dateOfBirth', 'Date of birth must be a real date in YYYY-MM-DD format.');
    else if (values.dateOfBirth > range.max) add('dateOfBirth', `User must be at least ${LIMITS.minAge} years old.`);
    else if (values.dateOfBirth < range.min) add('dateOfBirth', `Date of birth can't be more than ${LIMITS.maxAge} years ago.`);
  }
  if (!values.status) add('status', 'Choose a status.');
  if (values.skills.length === 0) add('skills', 'Choose at least one skill.');
  if (values.bio.length > LIMITS.bioMaxLength) add('bio', `Bio must be ${LIMITS.bioMaxLength} characters or fewer.`);
  return errors;
}

/** What to send: trimmed, with an empty password left out when editing and the avatar only if it changed */
export function toPayload(values: UserFormValues, editing: boolean, avatarChanged: boolean) {
  const payload: Record<string, unknown> = {
    name: values.name.trim(),
    email: values.email.trim(),
    username: values.username.trim(),
    role: values.role,
    country: values.country,
    status: values.status,
    skills: values.skills,
    dateOfBirth: values.dateOfBirth,
    experience: values.experience,
    bio: values.bio.trim(),
    access: values.access,
    twoFactor: values.twoFactor,
  };
  const password = values.password.trim();
  if (password || !editing) payload.password = password;
  if (avatarChanged || (!editing && values.avatar)) payload.avatar = values.avatar;
  return payload;
}
