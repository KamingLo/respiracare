"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { KELURAHAN } from "@/lib/data";
import {
  ROLE_OPTIONS,
  addAccount,
  deleteAccount,
  updateAccount,
  useAccounts,
  type AccountFields,
  type Officer,
  type OfficerRole,
} from "@/lib/officer-session";

type FormTarget = { mode: "add" } | { mode: "edit"; account: Officer };

type FormValues = {
  name: string;
  nip: string;
  email: string;
  phone: string;
  role: OfficerRole;
  assignedKelurahan: string; // "" = semua wilayah
  isActive: boolean;
};

const FIELD_BOX =
  "flex h-12 items-center rounded-2xl border-2 border-line bg-white px-4 focus-within:border-brand has-[:disabled]:bg-surface";
const FIELD_INPUT = "t-body w-full bg-transparent outline-none disabled:text-ink-soft";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="t-label">{label}</span>
      {children}
    </label>
  );
}

function wilayahOf(a: Officer): string {
  const kel = a.assignedKelurahan ? KELURAHAN.find((k) => k.id === a.assignedKelurahan) : undefined;
  return kel ? `${kel.name} • ${kel.kecamatan}` : "Semua wilayah";
}

export default function AccountManager({ officer }: { officer: Officer }) {
  const accounts = useAccounts();
  const isAdmin = officer.role === "admin";
  const [form, setForm] = useState<FormTarget | null>(null);
  const [removing, setRemoving] = useState<Officer | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <section className="rounded-card border border-line bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="t-section">Semua akun petugas</h2>
          <p className="t-label text-ink-soft">{accounts.length} akun terdaftar</p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setNotice(null);
              setForm({ mode: "add" });
            }}
            className="t-chip flex h-11 items-center gap-2 rounded-2xl bg-brand px-4 text-white transition-colors hover:bg-brand-deep"
          >
            <Plus size={18} aria-hidden="true" />
            Tambah akun
          </button>
        )}
      </div>

      {notice && (
        <p role="status" className="t-label mt-3 rounded-2xl bg-mint px-4 py-2 text-brand-deep">
          {notice}
        </p>
      )}

      <ul className="mt-3 flex flex-col gap-2">
        {accounts.map((a) => {
          const isSelf = a.email === officer.email;
          return (
            <li key={a.email} className="rounded-2xl bg-surface px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="t-tile block truncate">
                    {a.name}
                    {isSelf && <span className="t-label text-ink-soft"> (Anda)</span>}
                  </span>
                  <div className="mt-1 flex flex-wrap gap-2">
                    <span className="t-chip rounded-full bg-mint px-3 py-1 text-brand-deep">{a.roleLabel}</span>
                    {!a.isActive && (
                      <span className="t-chip rounded-full bg-[#fde7e4] px-3 py-1 text-[#8f1b11]">Nonaktif</span>
                    )}
                  </div>
                </div>

                {isAdmin && (
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      aria-label={`Ubah akun ${a.name}`}
                      title="Ubah akun"
                      onClick={() => {
                        setNotice(null);
                        setForm({ mode: "edit", account: a });
                      }}
                      className="grid h-11 w-11 place-items-center rounded-2xl border-2 border-line bg-white transition-colors hover:border-brand"
                    >
                      <Pencil size={18} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Hapus akun ${a.name}`}
                      title={isSelf ? "Akun yang sedang dipakai tidak dapat dihapus" : "Hapus akun"}
                      disabled={isSelf}
                      onClick={() => {
                        setNotice(null);
                        setRemoving(a);
                      }}
                      className="grid h-11 w-11 place-items-center rounded-2xl border-2 border-line bg-white transition-colors enabled:hover:border-danger enabled:hover:text-danger disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Trash2 size={18} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              <dl className="mt-3 grid gap-2 sm:grid-cols-2">
                <div>
                  <dt className="t-label text-ink-soft">NIP</dt>
                  <dd className="t-chip break-all">{a.nip}</dd>
                </div>
                <div>
                  <dt className="t-label text-ink-soft">Email</dt>
                  <dd className="t-chip break-all">{a.email}</dd>
                </div>
                <div>
                  <dt className="t-label text-ink-soft">Wilayah tugas</dt>
                  <dd className="t-chip">{wilayahOf(a)}</dd>
                </div>
                {a.phone && (
                  <div>
                    <dt className="t-label text-ink-soft">Telepon</dt>
                    <dd className="t-chip">{a.phone}</dd>
                  </div>
                )}
              </dl>
            </li>
          );
        })}
      </ul>

      {isAdmin && form && (
        <AccountFormDialog
          target={form}
          selfEmail={officer.email}
          onSaved={setNotice}
          onClose={() => setForm(null)}
        />
      )}
      {isAdmin && removing && (
        <ConfirmDeleteDialog account={removing} onDeleted={setNotice} onClose={() => setRemoving(null)} />
      )}
    </section>
  );
}

function AccountFormDialog({
  target,
  selfEmail,
  onSaved,
  onClose,
}: {
  target: FormTarget;
  selfEmail: string;
  onSaved: (message: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const editing = target.mode === "edit" ? target.account : null;
  const isSelf = editing?.email === selfEmail;

  const [values, setValues] = useState<FormValues>(() =>
    editing
      ? {
          name: editing.name,
          nip: editing.nip,
          email: editing.email,
          phone: editing.phone ?? "",
          role: editing.role,
          assignedKelurahan: editing.assignedKelurahan ?? "",
          isActive: editing.isActive,
        }
      : { name: "", nip: "", email: "", phone: "", role: "field_officer", assignedKelurahan: "", isActive: true },
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields: AccountFields = {
      name: values.name,
      nip: values.nip,
      email: values.email,
      phone: values.phone || undefined,
      role: values.role,
      assignedKelurahan: values.assignedKelurahan || undefined,
      isActive: values.isActive,
    };
    const result = editing ? updateAccount(editing.email, fields) : addAccount(fields);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onSaved(editing ? "Akun berhasil diperbarui." : "Akun berhasil ditambahkan.");
    ref.current?.close();
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) ref.current?.close();
      }}
      aria-labelledby="akun-form-title"
      className="m-auto w-[min(92vw,480px)] overflow-hidden rounded-card border border-line bg-white p-0 text-ink"
    >
      <form onSubmit={handleSubmit} className="flex max-h-[calc(100dvh-32px)] flex-col gap-4 overflow-y-auto p-5">
        <h2 id="akun-form-title" className="t-section">
          {editing ? "Ubah akun petugas" : "Tambah akun petugas"}
        </h2>

        <Field label="Nama">
          <span className={FIELD_BOX}>
            <input
              className={FIELD_INPUT}
              value={values.name}
              onChange={(e) => set("name", e.target.value)}
              autoComplete="off"
              required
            />
          </span>
        </Field>

        <Field label="NIP">
          <span className={FIELD_BOX}>
            <input
              className={FIELD_INPUT}
              value={values.nip}
              onChange={(e) => set("nip", e.target.value)}
              inputMode="numeric"
              autoComplete="off"
              required
            />
          </span>
        </Field>

        <Field label="Email">
          <span className={FIELD_BOX}>
            <input
              type="email"
              className={FIELD_INPUT}
              value={values.email}
              onChange={(e) => set("email", e.target.value)}
              disabled={isSelf}
              autoComplete="off"
              required
            />
          </span>
        </Field>

        <Field label="No. telepon (opsional)">
          <span className={FIELD_BOX}>
            <input
              type="tel"
              className={FIELD_INPUT}
              value={values.phone}
              onChange={(e) => set("phone", e.target.value)}
              placeholder="Mis. 081234567890"
              autoComplete="off"
            />
          </span>
        </Field>

        <Field label="Peran">
          <span className={FIELD_BOX}>
            <select
              className={FIELD_INPUT}
              value={values.role}
              onChange={(e) => set("role", e.target.value as OfficerRole)}
              disabled={isSelf}
            >
              {ROLE_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </span>
        </Field>

        <Field label="Wilayah tugas">
          <span className={FIELD_BOX}>
            <select
              className={FIELD_INPUT}
              value={values.assignedKelurahan}
              onChange={(e) => set("assignedKelurahan", e.target.value)}
            >
              <option value="">Semua wilayah</option>
              {KELURAHAN.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name} • {k.kecamatan}
                </option>
              ))}
            </select>
          </span>
        </Field>

        <label className="t-chip flex items-center gap-3 rounded-xl has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-lung">
          <input
            type="checkbox"
            className="size-5 accent-brand"
            checked={values.isActive}
            onChange={(e) => set("isActive", e.target.checked)}
            disabled={isSelf}
          />
          Akun aktif (bisa masuk)
        </label>

        {isSelf && (
          <p className="t-label text-ink-soft">
            Email, peran, dan status aktif akun Anda sendiri tidak dapat diubah.
          </p>
        )}
        {!editing && (
          <p className="t-label text-ink-soft">Akun baru memakai kata sandi demo yang sama dengan akun lainnya.</p>
        )}
        {error && (
          <p role="alert" className="t-label text-danger">
            {error}
          </p>
        )}

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="t-chip h-12 rounded-2xl border-2 border-line bg-white transition-colors hover:border-brand"
          >
            Batal
          </button>
          <button
            type="submit"
            className="t-chip h-12 rounded-2xl bg-brand text-white transition-colors hover:bg-brand-deep"
          >
            Simpan
          </button>
        </div>
      </form>
    </dialog>
  );
}

function ConfirmDeleteDialog({
  account,
  onDeleted,
  onClose,
}: {
  account: Officer;
  onDeleted: (message: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  function handleDelete() {
    const result = deleteAccount(account.email);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onDeleted(`Akun ${account.name} berhasil dihapus.`);
    ref.current?.close();
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) ref.current?.close();
      }}
      aria-labelledby="akun-hapus-title"
      className="m-auto w-[min(92vw,420px)] overflow-hidden rounded-card border border-line bg-white p-0 text-ink"
    >
      <div className="flex max-h-[calc(100dvh-32px)] flex-col gap-4 overflow-y-auto p-5">
        <h2 id="akun-hapus-title" className="t-section">
          Hapus akun ini?
        </h2>
        <p className="t-body">
          Akun <strong>{account.name}</strong> ({account.email}) tidak akan bisa dipakai masuk lagi. Untuk menutup akses
          sementara, cukup nonaktifkan lewat menu Ubah.
        </p>
        {error && (
          <p role="alert" className="t-label text-danger">
            {error}
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="t-chip h-12 rounded-2xl border-2 border-line bg-white transition-colors hover:border-brand"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="t-chip h-12 rounded-2xl bg-danger text-white transition-opacity hover:opacity-90"
          >
            Hapus
          </button>
        </div>
      </div>
    </dialog>
  );
}