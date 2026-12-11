// Thin wrapper around fetch: relative URLs only, parses JSON,
// and throws an Error carrying the server's error.message on failure.
export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export async function request(path, { method = 'GET', body, signal } = {}) {
  const options = { method, signal, headers: {} };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(path, options);
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError('Cannot reach the server', 0);
  }

  if (response.status === 204) return null;

  let data = null;
  try {
    data = await response.json();
  } catch {
    // non-JSON body (e.g. a gateway error page)
  }

  if (!response.ok) {
    const info = data?.error;
    throw new ApiError(
      info?.message ?? `Request failed (${response.status})`,
      response.status,
      info?.details,
    );
  }
  return data;
}
