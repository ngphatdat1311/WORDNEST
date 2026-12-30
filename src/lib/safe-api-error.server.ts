const INTERNAL_ERROR_LEAK_RE =
  /(SQLITE|D1_ERROR|D1_|no such (?:table|column)|syntax error|UNIQUE constraint|FOREIGN KEY constraint|CHECK constraint|ENOENT|EACCES|EPERM|ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|fetch failed|Unexpected token|Unexpected end of JSON|JSON\.parse|Cannot read propert|is not a function|is not defined|TypeError:|ReferenceError:|RangeError:|SyntaxError:|at\s+\S+\s+\(|\/home\/|\/var\/|\/usr\/|\/tmp\/|[A-Za-z]:\\|AIza[0-9A-Za-z_-]{10,}|Bearer\s+\S+|sk-[A-Za-z0-9]{10,}|re_[A-Za-z0-9_]{10,}|whsec_[A-Za-z0-9_]{8,}|x-api-key|password_hash|session_secret)/i;

export interface SafeApiErrorResult {
  message: string;
  status: number;
  errorName: string;
}

function isCloudGatewayHttpErrorLike(err: unknown): err is Error & { status: number } {
  return (
    err instanceof Error &&
    err.name === 'CloudGatewayHttpError' &&
    typeof (err as { status?: unknown }).status === 'number'
  );
}

/**
 * Resolves a client-safe error message and HTTP status without leaking raw
 * database/SQL/FS/network/stack/secret internals (`TD-004` / `SEC-006`).
 */
export function resolveSafeApiError(
  err: unknown,
  fallbackMessage: string,
  options?: {
    allowDomainMessage?: boolean;
    defaultStatus?: number;
    domainStatus?: number;
  }
): SafeApiErrorResult {
  const errorName = err instanceof Error ? err.name || 'Error' : 'UnknownError';
  const defaultStatus = options?.defaultStatus ?? 500;

  if (isCloudGatewayHttpErrorLike(err)) {
    if (err.status >= 400 && err.status < 500) {
      const msg = String(err.message || '').trim();
      if (msg && msg.length <= 240 && !INTERNAL_ERROR_LEAK_RE.test(msg)) {
        return { message: msg, status: err.status, errorName };
      }
    }
    return {
      message: fallbackMessage,
      status: err.status >= 400 && err.status < 600 ? err.status : defaultStatus,
      errorName,
    };
  }

  if (options?.allowDomainMessage && err instanceof Error) {
    const msg = String(err.message || '').trim();
    if (msg && msg.length <= 240 && !INTERNAL_ERROR_LEAK_RE.test(msg)) {
      return {
        message: msg,
        status: options.domainStatus ?? 400,
        errorName,
      };
    }
  }

  return {
    message: fallbackMessage,
    status: defaultStatus,
    errorName,
  };
}
