"use client";

import { useActionState } from "react";
import { loginAction } from "./actions";

export function LoginForm() {
  const [state, formAction, isPending] = useActionState(loginAction, null);

  return (
    <form action={formAction} className="w-full max-w-sm space-y-4">
      {state?.error && (
        <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-600">
          {state.error}
        </div>
      )}
      <div>
        <label className="block text-sm font-medium text-gray-700" htmlFor="tenantCode">
          Kode Tenant
        </label>
        <input
          id="tenantCode"
          name="tenantCode"
          type="text"
          required
          autoComplete="organization"
          className="mt-1 block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-zinc-900 shadow-sm placeholder:text-zinc-400 autofill:text-zinc-900 autofill:[-webkit-text-fill-color:#18181b] [&:-webkit-autofill]:text-zinc-900 [&:-webkit-autofill]:[-webkit-text-fill-color:#18181b] focus:border-emerald-600 focus:ring-emerald-600 focus:outline-none sm:text-sm"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className="mt-1 block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-zinc-900 shadow-sm placeholder:text-zinc-400 autofill:text-zinc-900 autofill:[-webkit-text-fill-color:#18181b] [&:-webkit-autofill]:text-zinc-900 [&:-webkit-autofill]:[-webkit-text-fill-color:#18181b] focus:border-emerald-600 focus:ring-emerald-600 focus:outline-none sm:text-sm"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700" htmlFor="password">
          Kata Sandi
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="mt-1 block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-zinc-900 shadow-sm placeholder:text-zinc-400 autofill:text-zinc-900 autofill:[-webkit-text-fill-color:#18181b] [&:-webkit-autofill]:text-zinc-900 [&:-webkit-autofill]:[-webkit-text-fill-color:#18181b] focus:border-emerald-600 focus:ring-emerald-600 focus:outline-none sm:text-sm"
        />
      </div>
      <button
        type="submit"
        disabled={isPending}
        className="flex w-full justify-center rounded-md border border-transparent bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-emerald-500 focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2 focus:outline-none disabled:opacity-50"
      >
        {isPending ? "Memproses..." : "Masuk"}
      </button>
    </form>
  );
}
