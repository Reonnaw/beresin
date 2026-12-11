// spare_parts uses 32-bit integers.
const MAX_INTEGER = 2_147_483_647;

function wholeNumber(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const number = Number(value);
  return number <= MAX_INTEGER ? number : null;
}

export type PartInput = { price: number; stock: number; is_active: boolean; stockBefore: number };

export function parsePartInput(formData: FormData): PartInput | { error: string } {
  const price = wholeNumber(formData.get("price"));
  if (!price) return { error: "Harga harus angka rupiah lebih dari 0." };
  const stock = wholeNumber(formData.get("stock"));
  if (stock === null) return { error: "Stok harus angka 0 atau lebih." };
  const stockBefore = wholeNumber(formData.get("stockBefore"));
  if (stockBefore === null) return { error: "Muat ulang halaman lalu coba lagi." };
  return { price, stock, stockBefore, is_active: formData.get("is_active") === "on" };
}
