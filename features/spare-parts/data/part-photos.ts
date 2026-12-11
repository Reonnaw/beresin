import type { StaticImageData } from "next/image";

import battery from "@/features/spare-parts/photos/battery.webp";
import expansionCard from "@/features/spare-parts/photos/expansion-card.webp";
import fan13 from "@/features/spare-parts/photos/fan-13.webp";
import fan16 from "@/features/spare-parts/photos/fan-16.webp";
import keyboard from "@/features/spare-parts/photos/keyboard.webp";
import mainboard13 from "@/features/spare-parts/photos/mainboard-13.webp";
import mainboard16 from "@/features/spare-parts/photos/mainboard-16.webp";
import numpad from "@/features/spare-parts/photos/numpad.webp";
import ram16gb from "@/features/spare-parts/photos/ram-16gb.webp";
import ram32gb from "@/features/spare-parts/photos/ram-32gb.webp";
import screen from "@/features/spare-parts/photos/screen.webp";
import ssd1tb from "@/features/spare-parts/photos/ssd-1tb.webp";
import ssd512gb from "@/features/spare-parts/photos/ssd-512gb.webp";

export type PartPhoto = {
  image: StaticImageData;
  alt: string;
  /** Wikimedia Commons credit. The licenses ask for the author, a link, and a note that we cropped it. */
  author: string;
  license: "CC0" | "CC BY 4.0" | "CC BY-SA 3.0" | "CC BY-SA 4.0";
  source: string;
};

const COMMONS = "https://commons.wikimedia.org/wiki/File:";

const batteryPhoto: PartPhoto = {
  image: battery,
  alt: "Baterai laptop Li-ion pipih dengan label spesifikasi",
  author: "Raimond Spekking",
  license: "CC BY-SA 4.0",
  source: `${COMMONS}Dell_Li-Ion_Battery_YRDD6-1339.jpg`,
};

const expansionCardPhoto: PartPhoto = {
  image: expansionCard,
  alt: "Expansion card modular dengan konektor USB-C di samping laptop",
  author: "Hdevine825",
  license: "CC BY 4.0",
  source: `${COMMONS}Framework-011424-1.jpg`,
};

const fan13Photo: PartPhoto = {
  image: fan13,
  alt: "Kipas laptop dengan pipa tembaga dan heatsink, tampak depan dan belakang",
  author: "Siarhei Besarab",
  license: "CC BY-SA 4.0",
  source: `${COMMONS}ThinkPad_X220_CPU_cooling_system_(fan_and_heatsink_assembly).jpg`,
};

const fan16Photo: PartPhoto = {
  image: fan16,
  alt: "Dua unit kipas laptop dengan pipa tembaga",
  author: "Siarhei V",
  license: "CC BY-SA 4.0",
  source: `${COMMONS}Lenovo_ThinkPad_X220_CPU_cooling_assemblies_(FRU_04W0435)_with_Toshiba_and_Delta_fans.jpg`,
};

const keyboardPhoto: PartPhoto = {
  image: keyboard,
  alt: "Keyboard laptop yang sudah dilepas, kabel fleksibelnya terlihat",
  author: "Maparchives",
  license: "CC0",
  source: `${COMMONS}Front_of_a_Dell_Nordic_Keyboard_Removed_from_a_Laptop.jpg`,
};

const mainboard13Photo: PartPhoto = {
  image: mainboard13,
  alt: "Mainboard laptop dengan dua slot RAM",
  author: "Siarhei Besarab",
  license: "CC BY-SA 4.0",
  source: `${COMMONS}Lenovo_ThinkPad_X220_motherboard_rear_side_(FRU_04W3290_with_Intel_Core_i5%E2%80%912540M).jpg`,
};

const mainboard16Photo: PartPhoto = {
  image: mainboard16,
  alt: "Mainboard laptop dengan kipas dan pipa pendingin terpasang",
  author: "Siarhei Besarab",
  license: "CC BY-SA 4.0",
  source: `${COMMONS}Lenovo_ThinkPad_X220_Motherboard_(FRU_04W3286)_with_empty_RAM_slots.jpg`,
};

const numpadPhoto: PartPhoto = {
  image: numpad,
  alt: "Tombol numpad",
  author: "Wassily",
  license: "CC BY-SA 3.0",
  source: `${COMMONS}Numpad.JPG`,
};

const ram16gbPhoto: PartPhoto = {
  image: ram16gb,
  alt: "Satu keping RAM SO-DIMM DDR5",
  author: "ITEagle Europe - Sebastiaan Broekhoven",
  license: "CC BY-SA 4.0",
  source: `${COMMONS}Micron_32_GB_DDR5-5600_SO-DIMM_-_front_view.jpg`,
};

const ram32gbPhoto: PartPhoto = {
  image: ram32gb,
  alt: "Dua keping RAM SO-DIMM DDR5",
  author: "ITEagle Europe - Sebastiaan Broekhoven",
  license: "CC BY-SA 4.0",
  source: `${COMMONS}SK_hynix_8_GB_DDR5-4800_SO-DIMM_HMCG66MEBSA092N.jpg`,
};

const screenPhoto: PartPhoto = {
  image: screen,
  alt: "Panel layar laptop tanpa bezel",
  author: "Siarhei Besarab",
  license: "CC BY-SA 4.0",
  source: `${COMMONS}Disassembled_LCD_screen_assembly_of_a_Lenovo_ThinkPad_X220.jpg`,
};

const ssd1tbPhoto: PartPhoto = {
  image: ssd1tb,
  alt: "SSD NVMe M.2 2280 berlabel hitam",
  author: "D-Kuru",
  license: "CC BY-SA 4.0",
  source: `${COMMONS}Samsung_980_PRO_PCIe_4.0_NVMe_SSD_1TB-top_PNr%C2%B00915.jpg`,
};

const ssd512gbPhoto: PartPhoto = {
  image: ssd512gb,
  alt: "SSD NVMe M.2 2280 dengan chip pengendali terlihat",
  author: "User5515",
  license: "CC0",
  source: `${COMMONS}NVMe_SSd.jpg`,
};

/** Real parts of the same kind, not the exact item sold: pages label them as illustrations. */
export const PART_PHOTOS: Partial<Record<string, PartPhoto>> = {
  "BRS-SCR-13-2K": screenPhoto,
  "BRS-SCR-16-QHD": screenPhoto,
  "BRS-KBD-13-ID": keyboardPhoto,
  "BRS-KBD-16-NUM": numpadPhoto,
  "BRS-BAT-13-61": batteryPhoto,
  "BRS-BAT-16-85": batteryPhoto,
  "BRS-FAN-13-HS": fan13Photo,
  "BRS-FAN-16-DUAL": fan16Photo,
  "BRS-SSD-512-G4": ssd512gbPhoto,
  "BRS-SSD-1T-G4": ssd1tbPhoto,
  "BRS-RAM-16-D5": ram16gbPhoto,
  "BRS-RAM-32-D5": ram32gbPhoto,
  "BRS-EXP-USBC": expansionCardPhoto,
  "BRS-EXP-HDMI": expansionCardPhoto,
  "BRS-MB-13-R7": mainboard13Photo,
  "BRS-MB-16-R9": mainboard16Photo,
};
