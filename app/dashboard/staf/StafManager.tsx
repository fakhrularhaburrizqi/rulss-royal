"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

import { STAFF_ROLE_NAMES } from "@/lib/validators/staf.validator";
import {
  createStaffAction,
  setStaffActiveAction,
  updateStaffRoleAction,
  type CreateStaffActionResult,
  type StaffActionResult,
} from "./staf-actions";

export type StaffRow = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  role: string | null;
  isSelf: boolean;
};

type RowFeedback = {
  tone: "ok" | "error";
  message: string;
};

type StafManagerProps = {
  initialRows: StaffRow[];
};

type CreateFormState = {
  name: string;
  email: string;
  password: string;
  role: string;
};

const EMPTY_FORM: CreateFormState = { name: "", email: "", password: "", role: "" };

const FIELD_CLASS =
  "min-h-11 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 transition-colors focus:border-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500/60 focus-visible:outline-none disabled:opacity-60";

const ROLE_SELECT_CLASS = FIELD_CLASS;

const ACTION_BUTTON_CLASS =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-zinc-700 px-3 py-2 text-sm font-medium text-zinc-100 transition-colors hover:border-zinc-500 hover:bg-zinc-800 focus-visible:ring-2 focus-visible:ring-emerald-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 disabled:opacity-60";

const PRIMARY_BUTTON_CLASS =
  "inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800 focus-visible:ring-2 focus-visible:ring-emerald-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 disabled:opacity-60";

function feedbackClass(tone: RowFeedback["tone"] | undefined): string {
  return `min-h-4 text-xs ${tone === "error" ? "text-red-400" : "text-emerald-400"}`;
}

function StatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        isActive
          ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-400"
          : "border-zinc-500/40 bg-zinc-500/15 text-zinc-400"
      }`}
    >
      {isActive ? "Aktif" : "Nonaktif"}
    </span>
  );
}

export function StafManager({ initialRows }: StafManagerProps) {
  const [rows, setRows] = useState<StaffRow[]>(initialRows);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Record<string, RowFeedback>>({});

  const [formOpen, setFormOpen] = useState(false);
  const [formBusy, setFormBusy] = useState(false);
  const [formFeedback, setFormFeedback] = useState<RowFeedback | null>(null);
  const [form, setForm] = useState<CreateFormState>(EMPTY_FORM);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (formOpen) {
      nameInputRef.current?.focus();
    }
  }, [formOpen]);

  const closeForm = useCallback(() => {
    setFormOpen(false);
    setForm(EMPTY_FORM);
    setFormFeedback(null);
  }, []);

  const applyResult = useCallback(
    (userId: string, result: StaffActionResult, successMessage: string) => {
      if (!result.ok) {
        setFeedback((prev) => ({
          ...prev,
          [userId]: { tone: "error", message: result.message },
        }));
        return;
      }

      setRows((prev) =>
        prev.map((row) =>
          row.id === userId
            ? { ...row, role: result.data.role, isActive: result.data.isActive }
            : row
        )
      );
      setFeedback((prev) => ({
        ...prev,
        [userId]: { tone: "ok", message: successMessage },
      }));
    },
    []
  );

  const handleRoleChange = useCallback(
    async (row: StaffRow, role: string) => {
      setBusyId(row.id);
      setFeedback((prev) => {
        const next = { ...prev };
        delete next[row.id];
        return next;
      });
      try {
        const result = await updateStaffRoleAction({ userId: row.id, role });
        applyResult(row.id, result, "Peran diperbarui.");
      } catch {
        setFeedback((prev) => ({
          ...prev,
          [row.id]: { tone: "error", message: "Peran gagal diperbarui. Silakan coba lagi." },
        }));
      } finally {
        setBusyId(null);
      }
    },
    [applyResult]
  );

  const handleActiveToggle = useCallback(
    async (row: StaffRow) => {
      const nextActive = !row.isActive;
      setBusyId(row.id);
      try {
        const result = await setStaffActiveAction({
          userId: row.id,
          isActive: nextActive,
        });
        applyResult(
          row.id,
          result,
          nextActive ? "Akun diaktifkan." : "Akun dinonaktifkan."
        );
      } catch {
        setFeedback((prev) => ({
          ...prev,
          [row.id]: { tone: "error", message: "Status akun gagal diperbarui. Silakan coba lagi." },
        }));
      } finally {
        setBusyId(null);
      }
    },
    [applyResult]
  );

  const handleCreate = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (formBusy) return;

      setFormBusy(true);
      setFormFeedback(null);
      try {
        const result: CreateStaffActionResult = await createStaffAction({
          name: form.name,
          email: form.email,
          password: form.password,
          role: form.role,
        });

        if (!result.ok) {
          setFormFeedback({ tone: "error", message: result.message });
          return;
        }

        setRows((prev) => [
          ...prev,
          {
            id: result.data.userId,
            name: result.data.name,
            email: result.data.email,
            isActive: result.data.isActive,
            role: result.data.role,
            isSelf: false,
          },
        ]);
        setForm(EMPTY_FORM);
        setFormOpen(false);
        setFormFeedback({ tone: "ok", message: "Staf ditambahkan." });
      } catch {
        setFormFeedback({
          tone: "error",
          message: "Staf gagal ditambahkan. Silakan coba lagi.",
        });
      } finally {
        setFormBusy(false);
      }
    },
    [form, formBusy]
  );

  const updateField = useCallback(
    (field: keyof CreateFormState) =>
      (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setForm((prev) => ({ ...prev, [field]: event.target.value }));
      },
    []
  );

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-zinc-200">Daftar staf</h3>
          <span role="status" className={feedbackClass(formFeedback?.tone)}>
            {formOpen ? "" : (formFeedback?.message ?? "")}
          </span>
        </div>
        <button
          type="button"
          className={PRIMARY_BUTTON_CLASS}
          aria-expanded={formOpen}
          aria-controls="form-tambah-staf"
          onClick={() => {
            if (formOpen) {
              closeForm();
            } else {
              setFormOpen(true);
              setFormFeedback(null);
            }
          }}
        >
          Tambah Staf
        </button>
      </div>

      {formOpen && (
        <form
          id="form-tambah-staf"
          onSubmit={(event) => void handleCreate(event)}
          className="mb-4 rounded-lg border border-zinc-800 bg-zinc-900 p-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-400">
                Nama
              </span>
              <input
                ref={nameInputRef}
                type="text"
                name="name"
                required
                minLength={2}
                maxLength={100}
                autoComplete="off"
                className={FIELD_CLASS}
                value={form.name}
                onChange={updateField("name")}
                disabled={formBusy}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-400">
                Email
              </span>
              <input
                type="email"
                name="email"
                required
                autoComplete="off"
                className={FIELD_CLASS}
                value={form.email}
                onChange={updateField("email")}
                disabled={formBusy}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-400">
                Kata sandi
              </span>
              <input
                type="password"
                name="password"
                required
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
                className={FIELD_CLASS}
                value={form.password}
                onChange={updateField("password")}
                disabled={formBusy}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-400">
                Peran
              </span>
              <select
                name="role"
                required
                className={ROLE_SELECT_CLASS}
                value={form.role}
                onChange={updateField("role")}
                disabled={formBusy}
              >
                <option value="" disabled>
                  Pilih peran
                </option>
                {STAFF_ROLE_NAMES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="submit" className={PRIMARY_BUTTON_CLASS} disabled={formBusy}>
              {formBusy ? "Menyimpan..." : "Simpan staf"}
            </button>
            <button
              type="button"
              className={ACTION_BUTTON_CLASS}
              disabled={formBusy}
              onClick={closeForm}
            >
              Batal
            </button>
            <span role="status" className={feedbackClass(formFeedback?.tone)}>
              {formFeedback?.message ?? ""}
            </span>
          </div>
        </form>
      )}

      {rows.length === 0 ? (
        <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-8 text-center">
          <p className="text-sm font-medium text-zinc-300">Belum ada staf</p>
          <p className="mt-1 text-sm text-zinc-400">
            Tenant ini belum memiliki akun staf selain akun yang masuk.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-zinc-800">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <caption className="sr-only">Daftar staf beserta peran dan status akun</caption>
            <thead className="bg-zinc-900">
              <tr className="border-b border-zinc-800">
                <th scope="col" className="px-4 py-3 font-semibold text-zinc-300">
                  Nama
                </th>
                <th scope="col" className="px-4 py-3 font-semibold text-zinc-300">
                  Email
                </th>
                <th scope="col" className="px-4 py-3 font-semibold text-zinc-300">
                  Peran
                </th>
                <th scope="col" className="px-4 py-3 font-semibold text-zinc-300">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 font-semibold text-zinc-300">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800 bg-zinc-950">
              {rows.map((row) => {
                const busy = busyId === row.id;
                const rowFeedback = feedback[row.id];

                return (
                  <tr key={row.id} className="align-middle">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-zinc-100">{row.name}</span>
                        {row.isSelf && (
                          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-400">
                            Akun Anda
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-zinc-400">{row.email}</td>
                    <td className="px-4 py-3">
                      {row.isSelf ? (
                        <span className="text-sm text-zinc-400">
                          {row.role ?? "Belum ada peran"}
                        </span>
                      ) : (
                        <select
                          className={ROLE_SELECT_CLASS}
                          value={row.role ?? ""}
                          disabled={busy}
                          aria-label={`Peran ${row.name}`}
                          onChange={(event) => void handleRoleChange(row, event.target.value)}
                        >
                          <option value="" disabled>
                            Pilih peran
                          </option>
                          {STAFF_ROLE_NAMES.map((role) => (
                            <option key={role} value={role}>
                              {role}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge isActive={row.isActive} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1">
                        {row.isSelf ? (
                          <span className="text-xs text-zinc-400">
                            Peran dan status akun sendiri tidak bisa diubah di sini.
                          </span>
                        ) : (
                          <button
                            type="button"
                            className={ACTION_BUTTON_CLASS}
                            disabled={busy}
                            onClick={() => void handleActiveToggle(row)}
                          >
                            {row.isActive ? "Nonaktifkan" : "Aktifkan"}
                          </button>
                        )}
                        <span role="status" className={feedbackClass(rowFeedback?.tone)}>
                          {busy ? "Menyimpan..." : (rowFeedback?.message ?? "")}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
