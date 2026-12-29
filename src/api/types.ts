// Shapes returned by the users-app-demo API (https://github.com/srinivasaimandi/users-app-demo)

export type Access = 'admin' | 'viewer';
export type Status = 'active' | 'invited' | 'suspended';

export interface User {
  id: number;
  name: string;
  email: string;
  username: string;
  role: string | null;
  country: string | null;
  status: Status;
  skills: string[];
  dateOfBirth: string | null;
  experience: number;
  bio: string;
  avatar: string | null;
  access: Access;
  twoFactor: boolean;
}

/** POST /api/login, /api/login/verify */
export interface Session {
  apiKey: string;
  workspace: string;
  expiresAt: string;
}

/** POST /api/login when the user has two-step verification on */
export interface TwoFactorChallenge {
  twoFactorRequired: true;
  challenge: string;
  email: string;
  workspace: string;
  message: string;
}

/** GET /api/me for a signed-in user */
export interface Me {
  id: number;
  name: string;
  username: string;
  email: string;
  access: Access;
  twoFactor: boolean;
  workspace: string;
  remember: boolean;
  expiresAt: string;
}

export interface Option {
  value: string;
  label: string;
}

/** GET /api/options (the parts the app uses) */
export interface Options {
  roles: Option[];
  statuses: Option[];
  skills: Option[];
}

/** POST /api/users and PUT /api/users/:id; the password is never returned */
export type UserInput = Partial<Omit<User, 'id'>> & { password?: string };

export interface Country {
  code: string;
  name: string;
}

/** GET /api/mail */
export interface MailMessage {
  id: string;
  to: string;
  subject: string;
  text: string;
  code: string | null;
  link: string | null;
  sentAt: string;
  read: boolean;
}

/** GET /api/users query; see public/scripts/userQuery.js on the server */
export interface UserQuery {
  q?: string;
  role?: string;
  status?: string;
  sort?: string;
  page?: number;
  limit?: number;
}

export interface UserPage {
  users: User[];
  total: number;
  page: number;
  totalPages: number;
}
