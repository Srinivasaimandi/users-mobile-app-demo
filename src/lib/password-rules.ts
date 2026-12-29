// A copy of the server's public/scripts/passwordRules.js: the rules for registering
// and resetting a password. The server checks them again. (Passwords an admin sets
// in the add/edit form aren't checked, on the server or here.)

export const MIN_LENGTH = 8;
export const MAX_LENGTH = 64;

interface Rule {
  /** Stable name for tests: `password-rule-<id>` */
  id: string;
  label: string;
  test: (password: string, username: string) => boolean;
}

export const RULES: Rule[] = [
  { id: 'length', label: `${MIN_LENGTH} to ${MAX_LENGTH} characters`, test: (p) => p.length >= MIN_LENGTH && p.length <= MAX_LENGTH },
  { id: 'upper', label: 'An uppercase letter', test: (p) => /[A-Z]/.test(p) },
  { id: 'lower', label: 'A lowercase letter', test: (p) => /[a-z]/.test(p) },
  { id: 'number', label: 'A number', test: (p) => /\d/.test(p) },
  { id: 'symbol', label: 'A symbol, such as ! or #', test: (p) => /[^A-Za-z0-9\s]/.test(p) },
  { id: 'spaces', label: 'No spaces', test: (p) => p.length > 0 && !/\s/.test(p) },
  {
    id: 'username',
    label: "Doesn't contain your username",
    test: (p, username) => p.length > 0 && !(username && p.toLowerCase().includes(username.toLowerCase())),
  },
];

/** Every rule with whether `password` meets it */
export function checkPassword(password: string, username = '') {
  return RULES.map(({ id, label, test }) => ({ id, label, met: test(password, username) }));
}

/** null when the password is fine, otherwise one message naming every rule it breaks (the server's wording) */
export function passwordProblem(password: string, username = ''): string | null {
  if (!password) return 'Password is required';
  const unmet = checkPassword(password, username).filter((rule) => !rule.met);
  if (unmet.length === 0) return null;
  return `Password must have: ${unmet.map((rule) => rule.label.toLowerCase()).join('; ')}`;
}
