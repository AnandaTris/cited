"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { destinationFrom } from "@/app/(auth)/_lib/internal-path";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { ORGANIZATION_COOKIE } from "@/lib/auth/current-user";
import {
  SESSION_COOKIE,
  createSession,
  destroySession,
  expiredSessionCookieOptions,
  sessionCookieOptions,
} from "@/lib/auth/session";
import { authenticateUser, registerUser } from "@/lib/auth/signup";
import { isDatabaseConfigured } from "@/lib/db/client";

/**
 * Form actions for sign-in, sign-up and sign-out.
 *
 * Expected failures — wrong password, taken email, demo mode — come back as
 * state for `useActionState`; only genuine faults throw. Success sets the
 * session cookie and redirects, so a successful call never returns.
 *
 * These are POST endpoints reachable without going through our forms, so every
 * one of them re-validates its input and none of them trusts a `next` value.
 */

export type LoginField = "email" | "password";
export type SignupField = "name" | "email" | "password" | "organizationName";

export interface AuthFormState<Field extends string> {
  /** Shown above the form, for failures that belong to no single field. */
  formError: string | null;
  fieldErrors: Partial<Record<Field, string>>;
  /** Echoed back so a rejected submit does not empty the form. Never a password. */
  values: Partial<Record<Exclude<Field, "password">, string>>;
}

export type LoginState = AuthFormState<LoginField>;
export type SignupState = AuthFormState<SignupField>;

const MAX_EMAIL_LENGTH = 254;
const MAX_NAME_LENGTH = 120;

const DEMO_MODE_MESSAGE =
  "This deployment runs on modelled demo data and has no database, so it has no accounts. " +
  "The demo dashboard is open to everyone.";

const CREDENTIALS_MESSAGE = "That email and password do not match an account.";

const loginSchema = z.object({
  email: z.email("Enter a valid email address.").max(MAX_EMAIL_LENGTH, "That email address is too long."),
  password: z
    .string()
    .min(1, "Enter your password.")
    .max(MAX_PASSWORD_LENGTH, "That password is too long."),
});

const signupSchema = z.object({
  name: z
    .string()
    .min(1, "Enter your name.")
    .max(MAX_NAME_LENGTH, `Keep your name under ${MAX_NAME_LENGTH} characters.`),
  email: z.email("Enter a valid email address.").max(MAX_EMAIL_LENGTH, "That email address is too long."),
  password: z
    .string()
    .min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters.`)
    .max(MAX_PASSWORD_LENGTH, "That password is too long."),
  organizationName: z
    .string()
    .min(1, "Enter your company or agency name.")
    .max(MAX_NAME_LENGTH, `Keep the organization name under ${MAX_NAME_LENGTH} characters.`),
});

export async function loginAction(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const email = trimmed(formData.get("email"));
  const password = raw(formData.get("password"));
  const destination = destinationFrom(formData.get("next"));
  const values = { email };

  if (!isDatabaseConfigured()) {
    return { formError: DEMO_MODE_MESSAGE, fieldErrors: {}, values };
  }

  const parsed = loginSchema.safeParse({ email, password });
  if (!parsed.success) {
    return { formError: null, fieldErrors: fieldErrors<LoginField>(parsed.error.issues), values };
  }

  const user = await authenticateUser(parsed.data);
  if (!user) {
    // One message for "no such account" and "wrong password" alike — split them
    // and the form becomes an account-enumeration oracle.
    return { formError: CREDENTIALS_MESSAGE, fieldErrors: {}, values };
  }

  await issueSession(user.id);
  redirect(destination);
}

export async function signupAction(_previous: SignupState, formData: FormData): Promise<SignupState> {
  const name = trimmed(formData.get("name"));
  const email = trimmed(formData.get("email"));
  const password = raw(formData.get("password"));
  const organizationName = trimmed(formData.get("organizationName"));
  const destination = destinationFrom(formData.get("next"));
  const values = { name, email, organizationName };

  if (!isDatabaseConfigured()) {
    return { formError: DEMO_MODE_MESSAGE, fieldErrors: {}, values };
  }

  const parsed = signupSchema.safeParse({ name, email, password, organizationName });
  if (!parsed.success) {
    return { formError: null, fieldErrors: fieldErrors<SignupField>(parsed.error.issues), values };
  }

  const result = await registerUser(parsed.data);
  if (!result.ok) {
    const errors: Partial<Record<SignupField, string>> = {};
    if (result.error.field) errors[result.error.field] = result.error.message;
    return {
      formError: result.error.field ? null : result.error.message,
      fieldErrors: errors,
      values,
    };
  }

  await issueSession(result.user.id);
  redirect(destination);
}

/** Usable directly as a `<form action={...}>` handler; the FormData argument is ignored. */
export async function logoutAction(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await destroySession(token);
  // Overwrite with matching attributes rather than delete(): a browser only
  // drops a cookie when path and flags line up with how it was set.
  jar.set(SESSION_COOKIE, "", expiredSessionCookieOptions());
  jar.delete(ORGANIZATION_COOKIE);
  redirect("/");
}

// ---------------------------------------------------------------------------

async function issueSession(userId: string): Promise<void> {
  const { token } = await createSession(userId);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, sessionCookieOptions());
  // A previous account's selection must not scope the new one; getCurrentUser
  // falls back anyway, but leaving it is one more thing to reason about.
  jar.delete(ORGANIZATION_COOKIE);
}

interface FieldIssue {
  readonly path: readonly PropertyKey[];
  readonly message: string;
}

/** First issue per field wins — a stack of messages on one input helps nobody. */
function fieldErrors<Field extends string>(
  issues: readonly FieldIssue[],
): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {};
  for (const issue of issues) {
    const key = issue.path[0];
    if (typeof key !== "string") continue;
    const field = key as Field;
    if (errors[field] === undefined) errors[field] = issue.message;
  }
  return errors;
}

function trimmed(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Passwords are taken verbatim: trimming one silently changes the secret. */
function raw(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value : "";
}
