// Fetch wrapper that:
// - sends cookies (credentials: "include")
// - parses the { data, error } envelope
// - throws with Arabic error messages on non-2xx responses

export interface ApiError {
  code?: string;
  message: string;
  status: number;
}

export class ApiRequestError extends Error implements ApiError {
  code?: string;
  status: number;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  const init: RequestInit = { method, credentials: "include", headers };

  if (body instanceof FormData) {
    init.body = body;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }

  const response = await fetch(path, init);

  if (response.status === 204) {
    return undefined as T;
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new ApiRequestError("استجابة غير صالحة من الخادم", response.status);
  }

  if (!response.ok) {
    const err =
      (json as {
        detail?:
          | string
          | Array<{ msg?: string; loc?: unknown[]; type?: string }>;
        error?: { code?: string; message?: string };
      }) ?? {};
    let message: string;
    if (err.error?.message) {
      message = err.error.message;
    } else if (typeof err.detail === "string") {
      message = err.detail;
    } else if (Array.isArray(err.detail) && err.detail.length > 0) {
      // FastAPI/Pydantic validation errors arrive as an array. Pick the first
      // message so the user sees a real reason instead of "[object Object]".
      const first = err.detail[0];
      const loc = Array.isArray(first?.loc) ? first.loc.slice(1).join(".") : "";
      message = first?.msg
        ? loc
          ? `${loc}: ${first.msg}`
          : first.msg
        : "بيانات غير صحيحة";
    } else {
      message = "حدث خطأ غير متوقع";
    }
    throw new ApiRequestError(message, response.status, err.error?.code);
  }

  return ((json as { data: T }).data ?? (json as T));
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body),
  del: <T>(path: string) => request<T>("DELETE", path),
};
