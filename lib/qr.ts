import QRCode from "qrcode";

export type QrCode = { size: number; path: string };

/**
 * A QR code as one SVG path: a 1x1 square per dark module, horizontal runs merged so the markup stays small.
 * Render it as `<svg viewBox="0 0 {size} {size}"><path d={path} /></svg>` (dark modules fill, nothing else needed).
 * Error correction level M survives a smudged print; the URL of a warranty fits in a version 4–5 symbol.
 */
export function createQr(text: string): QrCode {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: "M" });
  const size = modules.size;
  let path = "";
  for (let row = 0; row < size; row++) {
    let col = 0;
    while (col < size) {
      if (!modules.get(row, col)) {
        col++;
        continue;
      }
      const start = col;
      while (col < size && modules.get(row, col)) col++;
      path += `M${start} ${row}h${col - start}v1h-${col - start}z`;
    }
  }
  return { size, path };
}
