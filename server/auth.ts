import { compareSync, hashSync } from 'bcryptjs';
import type { Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { RegistrationRole, Role, User } from '../src/app/shared/models/user.model.ts';
import {
  GOVERNORATES,
  isEmail,
  isPastBirthDate,
  isStrongPassword,
} from '../src/app/shared/validators/account-rules.ts';
import type { StoredUser } from './db.model.ts';

const TOKEN_LIFETIME = '2h';
const ALGORITHM = 'HS256';
const REGISTRATION_ROLES: readonly unknown[] = ['fan', 'manager'] satisfies RegistrationRole[];
const GENDERS: readonly unknown[] = ['male', 'female'];

/** The parts of the database that auth needs. */
export interface UserStore {
  all(): StoredUser[];
  /** An id that was never used before, not even by a removed user. */
  nextId(): number;
  add(user: StoredUser): void;
  /** Replaces the user with the same id. */
  update(user: StoredUser): void;
  remove(id: number): void;
}

/** Removes the password hash. Every user sent to a client must go through here. */
export function toPublicUser({ passwordHash: _, ...user }: StoredUser): User {
  return user;
}

/** The signed-in user. Only valid after `authenticate`. */
export function currentUser(res: Response): StoredUser {
  return res.locals['user'];
}

/** Lets a request through only with a valid token for an account that is still approved. */
export function authenticate(users: UserStore, secret: string): RequestHandler {
  return (req, res, next) => {
    const user = userFromToken(req, users, secret);
    if (!user) {
      res.status(401).json({ message: 'Please log in to continue.' });
      return;
    }
    res.locals['user'] = user;
    next();
  };
}

function userFromToken(req: Request, users: UserStore, secret: string): StoredUser | undefined {
  const token = /^Bearer (.+)$/i.exec(req.headers.authorization ?? '')?.[1];
  if (!token) return undefined;
  try {
    const { sub } = jwt.verify(token, secret, { algorithms: [ALGORITHM] });
    // Read the user again, so a removed account or a changed role takes effect at once.
    return users.all().find((user) => String(user.id) === sub && user.status === 'approved');
  } catch {
    return undefined;
  }
}

/** Use after `authenticate`. */
export function allow(...roles: Role[]): RequestHandler {
  return (_req, res, next) => {
    if (roles.includes(currentUser(res).role)) next();
    else forbid(res);
  };
}

export function forbid(res: Response): void {
  res.status(403).json({ message: 'You do not have permission to do this.' });
}

export function login(users: UserStore, secret: string): RequestHandler {
  return (req, res) => {
    const { username, password } = req.body ?? {};
    const user = users.all().find((candidate) => sameUsername(candidate.username, username));

    if (!user || typeof password !== 'string' || !compareSync(password, user.passwordHash)) {
      res.status(401).json({ message: 'Wrong username or password.' });
      return;
    }
    if (user.status !== 'approved') {
      res
        .status(403)
        .json({ message: 'Your account is waiting for approval by an administrator.' });
      return;
    }

    const token = jwt.sign({ role: user.role }, secret, {
      algorithm: ALGORITHM,
      subject: String(user.id),
      expiresIn: TOKEN_LIFETIME,
    });
    res.json({ token, user: toPublicUser(user) });
  };
}

export function register(users: UserStore): RequestHandler {
  return (req, res) => {
    const body: Record<string, unknown> = req.body ?? {};
    const problem = registrationProblem(body);
    if (problem) {
      res.status(400).json({ message: problem });
      return;
    }

    const text = (field: string) => String(body[field]).trim();
    if (users.all().some((user) => sameUsername(user.username, text('username')))) {
      res.status(409).json({ message: 'This username is already in use.' });
      return;
    }

    // Fields are copied one by one, so a client cannot set its own id or status.
    const user: StoredUser = {
      id: users.nextId(),
      username: text('username'),
      firstName: text('firstName'),
      lastName: text('lastName'),
      birthDate: text('birthDate'),
      gender: body['gender'] as User['gender'],
      city: text('city'),
      ...(body['address'] ? { address: text('address') } : {}),
      email: text('email'),
      role: body['role'] as RegistrationRole,
      status: 'pending',
      passwordHash: hashSync(String(body['password']), 10),
    };
    users.add(user);
    res.status(201).json(toPublicUser(user));
  };
}

/**
 * Use after checking that the user is an administrator. The role is the one asked for at
 * registration; the request body is ignored. Approving twice is harmless.
 */
export function approveUser(users: UserStore): RequestHandler {
  return (req, res) => {
    const user = users.all().find(({ id }) => String(id) === req.params['id']);
    if (!user) {
      res.status(404).json({ message: 'This user does not exist.' });
      return;
    }
    const approved: StoredUser = { ...user, status: 'approved' };
    users.update(approved);
    res.json(toPublicUser(approved));
  };
}

function registrationProblem(body: Record<string, unknown>): string | undefined {
  const required = ['username', 'password', 'firstName', 'lastName', 'birthDate', 'city', 'email'];
  const missing = required.find((field) => {
    const value = body[field];
    return typeof value !== 'string' || !value.trim();
  });
  if (missing) return `${missing} is required.`;
  if (body['address'] != null && typeof body['address'] !== 'string') {
    return 'address must be text.';
  }
  const text = (field: string) => String(body[field]).trim();
  if (!isEmail(text('email'))) return 'email must look like name@example.com.';
  if (!isStrongPassword(String(body['password']))) {
    return 'password needs 8 or more characters, with a small letter, a capital and a number.';
  }
  if (!isPastBirthDate(text('birthDate'))) return 'birthDate must be a date in the past.';
  if (!GOVERNORATES.includes(text('city'))) return 'city must be an Egyptian governorate.';
  if (!GENDERS.includes(body['gender'])) return 'gender must be male or female.';
  if (!REGISTRATION_ROLES.includes(body['role'])) return 'role must be fan or manager.';
  return undefined;
}

/** Usernames ignore case, so "Fan1" cannot pose as "fan1". */
function sameUsername(stored: string, given: unknown): boolean {
  return typeof given === 'string' && stored.toLowerCase() === given.trim().toLowerCase();
}
