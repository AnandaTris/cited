/**
 * The single shape every action in src/app/actions/workspace.ts returns.
 *
 * Expected failures — a bad domain, a plan limit, a workspace the caller does
 * not own — come back as `error` state rather than thrown exceptions, so the
 * form can render them in place. Thrown errors are for bugs only.
 *
 * `message` is always safe to render verbatim: it never carries an id, a hash,
 * or anything the caller did not already supply.
 */
export interface ActionState {
  status: "idle" | "ok" | "error";
  message: string;
}

export const IDLE: ActionState = { status: "idle", message: "" };

export function ok(message: string): ActionState {
  return { status: "ok", message };
}

export function failed(message: string): ActionState {
  return { status: "error", message };
}

/**
 * API key creation only. `secret` is the plaintext key, which exists in exactly
 * one response and is never stored — see src/lib/db/repositories/apiKeys.ts.
 */
export interface NewApiKeyState extends ActionState {
  secret?: string;
  prefix?: string;
}

export const IDLE_KEY: NewApiKeyState = { status: "idle", message: "" };
