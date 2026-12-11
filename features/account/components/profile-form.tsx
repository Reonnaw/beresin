"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Field, inputStyles } from "@/components/ui/field";
import { type ProfileFormState, updateProfile } from "@/features/account/actions";
import type { Profile } from "@/types/domain";

export function ProfileForm({ profile }: { profile: Pick<Profile, "full_name" | "phone"> }) {
  const [state, formAction, pending] = useActionState<ProfileFormState, FormData>(updateProfile, {});

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Field id="full_name" label="Nama lengkap">
        <input
          id="full_name"
          name="full_name"
          autoComplete="name"
          maxLength={100}
          required
          defaultValue={profile.full_name ?? ""}
          className={inputStyles}
        />
      </Field>
      <Field id="phone" label="Nomor telepon" hint="Dipakai admin untuk konfirmasi pengiriman dan jadwal servis.">
        <input
          id="phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          maxLength={20}
          defaultValue={profile.phone ?? ""}
          aria-describedby="phone-message"
          className={inputStyles}
        />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Menyimpan…" : "Simpan data diri"}
        </Button>
        <p className="text-sm" aria-live="polite">
          {state.error ? (
            <span className="text-danger">{state.error}</span>
          ) : (
            state.saved && <span className="text-success">Tersimpan.</span>
          )}
        </p>
      </div>
    </form>
  );
}
