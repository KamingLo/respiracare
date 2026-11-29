const API = process.env.NEXT_PUBLIC_API_URL;
const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === "true";

const MOCK_OFFICER = {
  id: "mock-1",
  name: "Admin Utama RespiraWatch",
  email: "admin@respirawatch.id",
  role: "admin",
};

export async function login(email: string, password: string) {
  if (USE_MOCK) {
    if (email !== MOCK_OFFICER.email || password !== "Password123!") {
      throw new Error("Kredensial tidak valid.");
    }
    localStorage.setItem("token", "mock-token");
    return MOCK_OFFICER;
  }

  const res = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.message);
  localStorage.setItem("token", json.data.token);
  return json.data.officer;
}

export async function authFetch(path: string, init: RequestInit = {}) {
  const token = localStorage.getItem("token");
  return fetch(`${API}${path}`, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${token}` },
  });
}