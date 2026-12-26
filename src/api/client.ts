const baseUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, "") ?? "";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { token?: string } = {},
): Promise<T> {
  const { token, ...init } = options;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init.headers as Record<string, string>),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const response = await fetch(`${baseUrl}${path}`, { ...init, headers });

  if (response.status === 204) return undefined as T;

  const body = await response.json();
  if (!response.ok) {
    throw new ApiError(response.status, body?.error ?? "Erro desconhecido.");
  }
  return body as T;
}

// ── Auth ──────────────────────────────────────────────────────────────────────

export type AuthUser = {
  id: string;
  email: string;
  displayName?: string | null;
  createdAt: string;
};

export type AuthResult = { token: string; user: AuthUser };

export function register(
  email: string,
  password: string,
  displayName?: string,
): Promise<AuthResult> {
  return request("/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password, displayName }),
  });
}

export function login(email: string, password: string): Promise<AuthResult> {
  return request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function logout(token: string): Promise<void> {
  return request("/auth/logout", { method: "POST", token });
}

// ── Sessions ──────────────────────────────────────────────────────────────────

export type ChatSession = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
};

export function listSessions(token: string): Promise<ChatSession[]> {
  return request("/sessions", { token });
}

export function createSession(token: string, title?: string): Promise<ChatSession> {
  return request("/sessions", {
    method: "POST",
    token,
    body: JSON.stringify({ title }),
  });
}

export function renameSession(token: string, id: string, title: string): Promise<ChatSession> {
  return request(`/sessions/${id}`, {
    method: "PATCH",
    token,
    body: JSON.stringify({ title }),
  });
}

export function deleteSession(token: string, id: string): Promise<void> {
  return request(`/sessions/${id}`, { method: "DELETE", token });
}

// ── Messages ──────────────────────────────────────────────────────────────────

export type RemoteMessage = {
  id: string;
  role: "USER" | "ASSISTANT";
  text: string;
  createdAt: string;
};

export function listMessages(token: string, sessionId: string): Promise<RemoteMessage[]> {
  return request(`/sessions/${sessionId}/messages`, { token });
}

export function saveMessage(
  token: string,
  sessionId: string,
  role: "USER" | "ASSISTANT",
  text: string,
): Promise<RemoteMessage> {
  return request(`/sessions/${sessionId}/messages`, {
    method: "POST",
    token,
    body: JSON.stringify({ role, text }),
  });
}
