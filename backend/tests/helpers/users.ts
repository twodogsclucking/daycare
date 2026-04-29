import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { prisma } from '../../src/lib/prisma';

// Bcrypt-shaped placeholder. Tests do not call /auth/login; they mint JWTs
// directly. Real auth flow is exercised separately via integration tests.
export const FAKE_HASH = '$2a$04$testhashfortestingpurposesonly.XXXXXXXXXXXXXXXXXXXXXX';

export type Role = 'SUPER_ADMIN' | 'SCHOOL_ADMIN' | 'TEACHER' | 'PARENT';

/**
 * Returns a 12-char hex suffix unique per call. Use ONCE per test file's
 * `beforeAll` and reuse it across all email addresses created in that suite,
 * so the suite's users are easy to delete in `afterAll`.
 */
export function makeSuiteSuffix(): string {
  return crypto.randomBytes(6).toString('hex');
}

export interface CreateTestUserArgs {
  /** Short label embedded in the email (e.g. "owner", "admin"). */
  label: string;
  /** The suite suffix from `makeSuiteSuffix()`. */
  suffix: string;
  role: Role;
}

export interface TestUser {
  id: string;
  email: string;
  role: Role;
  token: string;
}

/**
 * Creates a user with a deterministic email of the form
 * `${label}-${suffix}@test.invalid` and returns id + minted JWT.
 *
 * Reads `process.env.JWT_SECRET` at call time. Fails fast if unset.
 */
export async function createTestUser(args: CreateTestUserArgs): Promise<TestUser> {
  const secret = process.env['JWT_SECRET'];
  if (!secret) {
    throw new Error('JWT_SECRET must be set before calling createTestUser()');
  }

  const email = `${args.label}-${args.suffix}@test.invalid`;
  const user = await prisma.user.create({
    data: { email, passwordHash: FAKE_HASH, role: args.role },
  });

  const token = jwt.sign({ userId: user.id, role: args.role }, secret);

  return { id: user.id, email, role: args.role, token };
}

/**
 * Deletes all users whose ids are in the provided list. Use in `afterAll`.
 * Caller is responsible for cascading any FK-bearing rows first
 * (e.g. uploads, invoices) — this helper does NOT cascade.
 */
export async function deleteTestUsers(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
}
