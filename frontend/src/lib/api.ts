const API = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api").replace(/\/$/, "");

export const SOCKET_URL = API.replace(/\/api$/, "");

export const TOKEN_KEY = "respiracare.token";
const DEVICE_KEY = "respiracare.device";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function getToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string) {
  try {
    sessionStorage.setItem(TOKEN_KEY, token);
  } catch {}
}

export function clearToken() {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {}
}

export function getDeviceHash(): string {
  try {
    let v = localStorage.getItem(DEVICE_KEY);
    if (!v) {
      v = `dev-${crypto.randomUUID()}`;
      localStorage.setItem(DEVICE_KEY, v);
    }
    return v;
  } catch {
    return `dev-${Date.now().toString(36)}`;
  }
}

interface Envelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

async function request<T>(path: string, init: RequestInit = {}, auth = false): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (auth) {
    const token = getToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }

  let res: Response;
  try {
    res = await fetch(`${API}${path}`, { ...init, headers });
  } catch {
    throw new ApiError("Tidak dapat terhubung ke server.", 0);
  }

  let json: Envelope<T> | null = null;
  try {
    json = (await res.json()) as Envelope<T>;
  } catch {
    json = null;
  }

  if (!res.ok || json?.success === false) {
    throw new ApiError(json?.message ?? `Permintaan gagal (${res.status}).`, res.status);
  }
  return json?.data as T;
}

export const apiGet = <T>(path: string, auth = false) => request<T>(path, {}, auth);

export const apiPost = <T>(path: string, body: unknown, auth = false) =>
  request<T>(path, { method: "POST", body: JSON.stringify(body) }, auth);

export const apiPatch = <T>(path: string, body: unknown, auth = false) =>
  request<T>(path, { method: "PATCH", body: JSON.stringify(body) }, auth);

export async function apiDownload(path: string, filename: string, auth = false) {
  const headers = new Headers();
  if (auth) {
    const token = getToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, { headers });
  } catch {
    throw new ApiError("Tidak dapat terhubung ke server.", 0);
  }
  if (!res.ok) throw new ApiError("Gagal mengunduh berkas.", res.status);
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}