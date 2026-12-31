/* global process */
import { createClient } from "@supabase/supabase-js";

const BEARER_PATTERN = /^Bearer\s+\S+$/;

function invalidAuthorizationError() {
  const error = new Error("Invalid authorization header.");
  error.statusCode = 401;
  return error;
}

function decodeJwtPayload(segment) {
  try {
    return JSON.parse(globalThis.Buffer.from(segment, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

function isServiceRoleBearer(token) {
  if (typeof token !== "string" || token.indexOf(".") === -1) return false;
  const segments = token.split(".");
  if (segments.length !== 3) return false;
  const payload = decodeJwtPayload(segments[1]);
  return payload && payload.role === "service_role";
}

export function resolveBearerAuthorization(req) {
  const header = req?.headers?.authorization || req?.headers?.Authorization;
  if (header === undefined || header === null || header === "") return null;
  if (typeof header !== "string" || !BEARER_PATTERN.test(header.trim())) throw invalidAuthorizationError();
  return header.trim();
}

// Validates a user bearer token for forwarding to a Supabase project. The
// service-role key is never accepted as a user credential.
export function validateUserAuthorization(authorization) {
  if (authorization === undefined || authorization === null || authorization === "") return null;
  if (typeof authorization !== "string" || !BEARER_PATTERN.test(authorization.trim())) throw invalidAuthorizationError();
  const trimmed = authorization.trim();
  if (isServiceRoleBearer(trimmed)) {
    const error = new Error("Service-role bearer tokens are not permitted for this request.");
    error.statusCode = 403;
    throw error;
  }
  return trimmed;
}

export function resolveUserAuthorization(req) {
  return validateUserAuthorization(resolveBearerAuthorization(req));
}

export function createResearchClient(env = process.env, createClientImpl = createClient, { authorization } = {}) {
  const url = env.RESEARCH_SUPABASE_URL;
  const anonKey = env.RESEARCH_SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new Error("Research Supabase configuration missing.");
  const validated = validateUserAuthorization(authorization);
  return createClientImpl(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    ...(validated ? { global: { headers: { Authorization: validated } } } : {}),
  });
}

export function createResearchRequestClient(req, env = process.env, createClientImpl = createClient) {
  return createResearchClient(env, createClientImpl, { authorization: resolveBearerAuthorization(req) });
}

export function createMembersClient(env = process.env, createClientImpl = createClient) {
  const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  const anonKey = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new Error("Members Supabase configuration missing.");
  return createClientImpl(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
}
