import { inlineLinkStyles } from "@/components/ui/text-link";
import type { Profile } from "@/types/domain";

export function CustomerContact({ profile }: { profile: Pick<Profile, "full_name" | "phone"> }) {
  return (
    <p className="text-sm">
      {profile.full_name ?? "Tanpa nama"}{" "}
      {profile.phone ? (
        <a href={`tel:${profile.phone.replace(/[^\d+]/g, "")}`} className={inlineLinkStyles}>
          {profile.phone}
        </a>
      ) : (
        <span className="text-muted">(belum isi nomor telepon)</span>
      )}
    </p>
  );
}
