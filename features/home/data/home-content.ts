import type { ModuleType } from "@/types/domain";

/*
 * Static homepage copy. Module types and SKU prefixes mirror supabase/seed.sql,
 * so every link below lands on catalog data that exists.
 */

export const HERO_CONTENT = {
  headline: "Bongkar laptopmu di layar dulu.",
  description:
    "Putar laptopnya, klik bagian yang bermasalah, dan lihat kisaran biaya sebelum membuka satu baut pun. Part yang cocok dan jadwal teknisi menunggu di langkah berikutnya.",
  /** Console tiles under the stage, in the order a visitor would take them. */
  actions: [
    { label: "Mulai Diagnostik 3D", href: "/workbench", tone: "accent" },
    { label: "Katalog Spare Part", href: "/spare-parts", tone: "surface" },
  ],
} as const;

export const CLOSING_CONTENT = {
  headline: "Ada yang rusak? Bongkar dulu di layar, baru di meja servis.",
  description: "Diagnosis di workbench tidak butuh akun. Masuk baru diperlukan saat kamu checkout part atau booking teknisi.",
} as const;

type HomeModule = {
  name: string;
  /** Shared prefix of this module's SKUs in the catalog. */
  skuPrefix: string;
  spec: string;
  /** What usually sends this module to the bench. */
  failure: string;
};

export const HOME_MODULES = {
  screen: {
    name: "Panel Layar",
    skuPrefix: "BRS-SCR",
    spec: '13.5" 2K · 16" QHD 165Hz',
    failure: "Panel retak, garis, backlight mati",
  },
  keyboard: {
    name: "Input Deck",
    skuPrefix: "BRS-KBD",
    spec: "Keyboard backlit + touchpad",
    failure: "Tombol mati, kena tumpahan",
  },
  battery: {
    name: "Battery Pack",
    skuPrefix: "BRS-BAT",
    spec: "Li-ion 4 cell · 61Wh / 85Wh",
    failure: "Cepat habis, menggembung",
  },
  fan: {
    name: "Kipas & Heatsink",
    skuPrefix: "BRS-FAN",
    spec: "Heatsink tembaga · kipas 4 pin",
    failure: "Berisik, panas berlebih",
  },
  ssd: {
    name: "NVMe SSD",
    skuPrefix: "BRS-SSD",
    spec: "M.2 2280 Gen4 · 512GB / 1TB",
    failure: "Tidak terdeteksi, booting lambat",
  },
  ram: {
    name: "RAM DDR5",
    skuPrefix: "BRS-RAM",
    spec: "SO-DIMM 5600MHz · 16GB / 32GB",
    failure: "Blue screen acak, bunyi beep",
  },
  expansion_card: {
    name: "Expansion Card",
    skuPrefix: "BRS-EXP",
    spec: "USB-C 3.2 · HDMI 2.1",
    failure: "Port longgar, tidak mengisi",
  },
  motherboard: {
    name: "Mainboard",
    skuPrefix: "BRS-MB",
    spec: "Ryzen 7 7840U · Ryzen 9 7940HS",
    failure: "Mati total, korsleting",
  },
} as const satisfies Record<ModuleType, HomeModule>;

type WorkflowStep = {
  title: string;
  description: string;
  /** A glimpse of what the visitor sees at this step; issue names and prices mirror supabase/seed.sql. */
  preview: readonly string[];
  link: { label: string; href: string };
};

export const WORKFLOW_STEPS = [
  {
    title: "Bongkar modelnya",
    description:
      "Putar laptop, geser explode view, dan klik modul untuk melihat letaknya di dalam chassis.",
    preview: ["Panel Layar", "Input Deck", "Battery Pack", "Kipas & Heatsink", "dan 4 modul lainnya"],
    link: { label: "Buka workbench", href: "/workbench" },
  },
  {
    title: "Centang gejalanya",
    description:
      "Pilih gejala per modul. Rentang biaya dan lama pengerjaan langsung dihitung dari daftar kerusakan.",
    preview: ["Panel layar retak", "Baterai drop", "Estimasi Rp1.850.000 – Rp3.400.000"],
    link: { label: "Mulai diagnosis", href: "/workbench" },
  },
  {
    title: "Ganti sendiri atau serahkan",
    description:
      "Pesan spare part yang kompatibel, atau kirim hasil diagnosis ke teknisi lewat booking servis.",
    preview: ["Pesan part yang cocok", "atau booking teknisi", "Pantau statusnya di Lacak Servis"],
    link: { label: "Booking servis", href: "/service/book" },
  },
] as const satisfies readonly WorkflowStep[];
