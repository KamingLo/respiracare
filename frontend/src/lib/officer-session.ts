"use client";

import { useSyncExternalStore } from "react";
import { ApiError, apiGet, apiPost, clearToken, setToken } from "@/lib/api";
import { KELURAHAN } from "@/lib/data";

export type OfficerRole = "admin" | "field_officer" | "health_analyst";

export type Officer = {
  email: string;
  name: string;
  nip: string;
  phone?: string;
  role: OfficerRole;
  roleLabel: string;
  assignedKelurahan?: string;
  isActive: boolean;
  puskesmas: string;
  canUpdateStatus: boolean;
  canSeeAllAccounts: boolean;
};

export const ROLE_LABEL: Record<OfficerRole, string> = {
  admin: "Admin",
  field_officer: "Petugas Lapangan",
  health_analyst: "Analis Kesehatan",
};

export const ROLE_OPTIONS: { value: OfficerRole; label: string }[] = [
  { value: "admin", label: ROLE_LABEL.admin },
  { value: "field_officer", label: ROLE_LABEL.field_officer },
  { value: "health_analyst", label: ROLE_LABEL.health_analyst },
];

export type AccountFields = Pick<
  Officer,
  "email" | "name" | "nip" | "phone" | "role" | "assignedKelurahan" | "isActive"
>;

const DEFAULT_UNIT = "Dinkes Kota Banjarmasin";

function buildOfficer(f: AccountFields, wilayah?: string): Officer {
  const kel = f.assignedKelurahan ? KELURAHAN.find((k) => k.id === f.assignedKelurahan) : undefined;
  return {
    ...f,
    roleLabel: ROLE_LABEL[f.role],
    puskesmas: wilayah ?? (kel ? kel.name : DEFAULT_UNIT),
    canUpdateStatus: f.role !== "health_analyst",
    canSeeAllAccounts: f.role === "admin",
  };
}

export const DEMO_PASSWORD = "Password123!";

const DEMO_ACCOUNT_FIELDS: AccountFields[] = [
  {
    email: "admin@respiracare.id",
    name: "Admin RespiraCare",
    nip: "199001012015011001",
    role: "admin",
    isActive: true,
  },
  {
    email: "field@respiracare.id",
    name: "Petugas Lapangan",
    nip: "199102022016021002",
    role: "field_officer",
    assignedKelurahan: "kelayan-selatan",
    isActive: true,
  },
  {
    email: "analyst@respiracare.id",
    name: "Analis Kesehatan",
    nip: "199203032017031003",
    role: "health_analyst",
    isActive: true,
  },
];

export const DEMO_ACCOUNTS: Officer[] = DEMO_ACCOUNT_FIELDS.map((f) => buildOfficer(f));

const KEY = "respiracare.officer";
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

let sessionRaw: string | null | undefined;
let sessionOfficer: Officer | null = null;

function parseOfficer(raw: string): Officer | null {
  try {
    const o = JSON.parse(raw) as Partial<Officer>;
    if (typeof o.email === "string" && typeof o.name === "string" && typeof o.role === "string" && o.role in ROLE_LABEL) {
      return o as Officer;
    }
  } catch {}
  return null;
}

function getSnapshot(): Officer | null {
  let raw: string | null = null;
  try {
    raw = sessionStorage.getItem(KEY);
  } catch {}
  if (raw === sessionRaw) return sessionOfficer;
  sessionRaw = raw;
  sessionOfficer = raw ? parseOfficer(raw) : null;
  return sessionOfficer;
}

export function useOfficer(): Officer | null | undefined {
  return useSyncExternalStore(subscribe, getSnapshot, () => undefined);
}

export type SignInResult = { ok: true } | { ok: false; error: string };

interface LoginData {
  token: string;
  officer: { id: string; name: string; nip: string; email: string; role: OfficerRole };
}

interface MeData {
  assignedKelurahan?: { name?: string } | string | null;
}

export async function signInOfficer(email: string, password: string): Promise<SignInResult> {
  try {
    const { token, officer } = await apiPost<LoginData>("/auth/login", {
      email: email.trim().toLowerCase(),
      password,
    });
    setToken(token);

    let wilayah: string | undefined;
    try {
      const me = await apiGet<MeData>("/auth/me", true);
      if (me.assignedKelurahan && typeof me.assignedKelurahan === "object" && me.assignedKelurahan.name) {
        wilayah = `Kel. ${me.assignedKelurahan.name}`;
      }
    } catch {}

    const built = buildOfficer(
      { email: officer.email, name: officer.name, nip: officer.nip, role: officer.role, isActive: true },
      wilayah,
    );

    try {
      sessionStorage.setItem(KEY, JSON.stringify(built));
    } catch {
      clearToken();
      return { ok: false, error: "Browser memblokir penyimpanan sesi. Aktifkan penyimpanan browser lalu coba lagi." };
    }
    emit();
    return { ok: true };
  } catch (e) {
    clearToken();
    return { ok: false, error: e instanceof ApiError ? e.message : "Gagal masuk. Coba lagi." };
  }
}

export function signOutOfficer() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
  clearToken();
  emit();
}

const ACCOUNTS_KEY = "respiracare.accounts.v2";

export type AccountResult = { ok: true } | { ok: false; error: string };

function isAccountFields(v: unknown): v is AccountFields {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.email === "string" &&
    typeof o.name === "string" &&
    typeof o.nip === "string" &&
    (o.phone === undefined || typeof o.phone === "string") &&
    typeof o.role === "string" &&
    o.role in ROLE_LABEL &&
    (o.assignedKelurahan === undefined || typeof o.assignedKelurahan === "string") &&
    typeof o.isActive === "boolean"
  );
}

let cachedAccountsRaw: string | null | undefined;
let cachedAccounts: Officer[] = DEMO_ACCOUNTS;

function readAccounts(): Officer[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(ACCOUNTS_KEY);
  } catch {}
  if (raw === cachedAccountsRaw) return cachedAccounts;
  cachedAccountsRaw = raw;
  cachedAccounts = DEMO_ACCOUNTS;
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0 && parsed.every(isAccountFields)) {
        cachedAccounts = parsed.map((f) => buildOfficer(f));
      }
    } catch {}
  }
  return cachedAccounts;
}

export function useAccounts(): Officer[] {
  return useSyncExternalStore(subscribe, readAccounts, () => DEMO_ACCOUNTS);
}

function writeAccounts(list: Officer[]): AccountResult {
  const data: AccountFields[] = list.map(({ email, name, nip, phone, role, assignedKelurahan, isActive }) => ({
    email,
    name,
    nip,
    phone,
    role,
    assignedKelurahan,
    isActive,
  }));
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(data));
  } catch {
    return { ok: false, error: "Browser memblokir penyimpanan. Aktifkan penyimpanan browser lalu coba lagi." };
  }
  emit();
  return { ok: true };
}

function requireAdmin(): AccountResult | null {
  const actor = getSnapshot();
  if (!actor || actor.role !== "admin") {
    return { ok: false, error: "Hanya admin yang dapat mengelola akun." };
  }
  return null;
}

function cleanFields(f: AccountFields): AccountFields | string {
  const email = f.email.trim().toLowerCase();
  const name = f.name.trim();
  const nip = f.nip.trim();
  const phone = f.phone?.trim() || undefined;
  if (!name) return "Nama wajib diisi.";
  if (!nip) return "NIP wajib diisi.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Format email tidak valid.";
  if (phone && !/^\+?[\d\s-]{8,15}$/.test(phone)) return "Nomor telepon tidak valid.";
  if (f.assignedKelurahan && !KELURAHAN.some((k) => k.id === f.assignedKelurahan)) {
    return "Wilayah tugas tidak dikenal.";
  }
  return {
    email,
    name,
    nip,
    phone,
    role: f.role,
    assignedKelurahan: f.assignedKelurahan || undefined,
    isActive: f.isActive,
  };
}

export function addAccount(fields: AccountFields): AccountResult {
  const denied = requireAdmin();
  if (denied) return denied;
  const cleaned = cleanFields(fields);
  if (typeof cleaned === "string") return { ok: false, error: cleaned };

  const list = readAccounts();
  if (list.some((a) => a.email === cleaned.email)) {
    return { ok: false, error: "Email sudah dipakai akun lain." };
  }
  if (list.some((a) => a.nip === cleaned.nip)) {
    return { ok: false, error: "NIP sudah dipakai akun lain." };
  }
  return writeAccounts([...list, buildOfficer(cleaned)]);
}

export function updateAccount(originalEmail: string, fields: AccountFields): AccountResult {
  const denied = requireAdmin();
  if (denied) return denied;
  const cleaned = cleanFields(fields);
  if (typeof cleaned === "string") return { ok: false, error: cleaned };

  const list = readAccounts();
  const target = list.find((a) => a.email === originalEmail);
  if (!target) return { ok: false, error: "Akun tidak ditemukan." };

  const isSelf = getSnapshot()?.email === originalEmail;
  if (isSelf && (cleaned.email !== originalEmail || cleaned.role !== target.role || !cleaned.isActive)) {
    return { ok: false, error: "Email, peran, dan status aktif akun Anda sendiri tidak dapat diubah." };
  }
  if (cleaned.email !== originalEmail && list.some((a) => a.email === cleaned.email)) {
    return { ok: false, error: "Email sudah dipakai akun lain." };
  }
  if (list.some((a) => a.email !== originalEmail && a.nip === cleaned.nip)) {
    return { ok: false, error: "NIP sudah dipakai akun lain." };
  }
  return writeAccounts(list.map((a) => (a.email === originalEmail ? buildOfficer(cleaned) : a)));
}

export function deleteAccount(email: string): AccountResult {
  const denied = requireAdmin();
  if (denied) return denied;
  if (getSnapshot()?.email === email) {
    return { ok: false, error: "Anda tidak dapat menghapus akun yang sedang dipakai." };
  }
  const list = readAccounts();
  const next = list.filter((a) => a.email !== email);
  if (next.length === list.length) return { ok: false, error: "Akun tidak ditemukan." };
  return writeAccounts(next);
}