const AUTHENTICATION_CODES = new Set(["PGRST301", "PGRST302", "PGRST303"]);

function readStatus(error) {
  if (typeof error?.statusCode === "number") return error.statusCode;
  if (typeof error?.status === "number") return error.status;
  return null;
}

export class ValidationError extends TypeError {
  constructor(message) {
    super(message);
    this.name = "ValidationError";
  }
}

export function isAuthenticationError(error) {
  if (!error) return false;
  if (readStatus(error) === 401) return true;
  return AUTHENTICATION_CODES.has(String(error.code || ""));
}

export function authenticationErrorResponse(error) {
  if (!isAuthenticationError(error)) return null;
  if (error?.message === "Invalid authorization header.") {
    return { status: 401, error: "Invalid authorization header." };
  }
  return { status: 401, error: "Authentication token is invalid or expired." };
}

export function forbiddenErrorResponse(error) {
  if (readStatus(error) !== 403) return null;
  if (error?.message === "Service-role bearer tokens are not permitted for this request.") {
    return { status: 403, error: error.message };
  }
  return { status: 403, error: "This request is not permitted." };
}

export function authorizationErrorResponse(error) {
  return authenticationErrorResponse(error) || forbiddenErrorResponse(error);
}

export function safeContextErrorResponse(error) {
  const authFailure = authorizationErrorResponse(error);
  if (authFailure) return authFailure;
  if (error instanceof ValidationError) {
    return { status: 400, error: error.message || "Invalid intelligence filters." };
  }
  return { status: 503, error: "Published intelligence could not be retrieved." };
}
