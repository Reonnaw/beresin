import type { ModuleType } from "@/types/domain";

export type UpgradeLevel = "Mudah" | "Sedang" | "Sulit";

type ModuleGuide = {
  /** The name a shop or technician would use. */
  aka: string;
  role: string;
  location: string;
  upgrade: string;
  level: UpgradeLevel;
};

/** Plain-language notes for first-time upgraders, shown when a part is picked on the workbench. */
export const MODULE_GUIDE = {
  screen: {
    aka: "Display, panel LCD",
    role: "Menampilkan gambar. Di dalamnya ada panel layar, bingkai (bezel), webcam, dan engsel.",
    location: "Di tutup laptop, tersambung ke mainboard lewat kabel tipis yang lewat engsel.",
    upgrade: "Diganti kalau retak, bergaris, atau gelap. Samakan ukuran, resolusi, dan konektor panelnya.",
    level: "Sedang",
  },
  keyboard: {
    aka: "Input deck, casing atas",
    role: "Bagian yang kamu sentuh: keyboard, touchpad, dan sandaran telapak tangan.",
    location: "Menutup seluruh bagian atas badan laptop. Lepas ini dulu untuk melihat isi laptop.",
    upgrade: "Diganti utuh kalau tombol mati atau kena tumpahan. Cukup dilepas, tanpa solder.",
    level: "Mudah",
  },
  battery: {
    aka: "Baterai Li-ion",
    role: "Menyimpan daya supaya laptop bisa dipakai tanpa charger.",
    location: "Paling depan di dalam badan laptop, tepat di bawah touchpad.",
    upgrade: "Ganti kalau cepat habis atau menggembung. Kapasitas lebih besar (Wh) berarti lebih awet.",
    level: "Mudah",
  },
  fan: {
    aka: "Kipas, heatsink, heat pipe",
    role: "Membuang panas prosesor. Pipa tembaga membawa panas ke sirip, lalu kipas meniupnya keluar.",
    location: "Di atas prosesor, sisi belakang kiri. Udara panas keluar lewat ventilasi belakang.",
    upgrade: "Tidak di-upgrade, tapi dibersihkan atau diganti kalau berisik. Ganti pasta termal tiap 1 sampai 2 tahun.",
    level: "Sedang",
  },
  ssd: {
    aka: "Penyimpanan, NVMe M.2",
    role: "Tempat Windows, aplikasi, dan semua file kamu disimpan.",
    location: "Keping kecil di mainboard, dikunci satu sekrup di ujungnya.",
    upgrade: "Upgrade paling terasa untuk laptop lambat. Pilih NVMe M.2 2280 dan cadangkan data dulu.",
    level: "Mudah",
  },
  ram: {
    aka: "Memori, SO-DIMM",
    role: "Memori kerja. Makin besar, makin banyak aplikasi dan tab yang bisa terbuka bersamaan.",
    location: "Dua keping di sebelah kanan prosesor, dijepit klip logam.",
    upgrade: "Naikkan ke 16 GB atau 32 GB. Pilih DDR5 SO-DIMM dan pasang sepasang supaya dual channel.",
    level: "Mudah",
  },
  expansion_card: {
    aka: "Port, kartu ekspansi",
    role: "Port yang bisa ditukar: USB-C, USB-A, HDMI, atau yang lain sesuai kebutuhan.",
    location: "Empat slot, dua di sisi kiri dan dua di sisi kanan.",
    upgrade: "Tinggal geser keluar dan masukkan kartu port lain. Tanpa obeng.",
    level: "Mudah",
  },
  motherboard: {
    aka: "Mainboard, papan utama",
    role: "Papan tempat prosesor (CPU) menempel dan semua komponen lain tersambung.",
    location: "Lapisan paling bawah, mengisi separuh belakang badan laptop.",
    upgrade: "Prosesor menempel di mainboard, jadi upgrade CPU berarti ganti mainboard. Sebaiknya lewat teknisi.",
    level: "Sulit",
  },
} as const satisfies Record<ModuleType, ModuleGuide>;
