import { PartRow } from "@/features/admin/components/part-row";
import { getAdminParts } from "@/features/admin/services/admin-service";
import { requireAdmin } from "@/features/auth/services/auth-service";

export async function PartList() {
  await requireAdmin("/admin/parts");
  const parts = await getAdminParts();

  return (
    <>
      <p className="-mt-3 max-w-2xl text-sm text-muted">
        Stok paling sedikit ada di atas. Hilangkan centang &quot;Dijual&quot; untuk menyembunyikan part dari katalog.
      </p>
      <ul className="flex flex-col divide-y divide-border border-y border-border">
        {parts.map(({ id, name, sku, price, stock, is_active }) => (
          <li key={id}>
            <PartRow part={{ id, name, sku, price, stock, is_active }} />
          </li>
        ))}
      </ul>
    </>
  );
}
