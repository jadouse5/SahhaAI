// SahhaAI — generate the QR code clinics scan to open the app.
//   npm run qr -- https://sahha-ai.vercel.app
// Writes public/qr.png (app) and deck/qr.png (pitch slide).
import QRCode from "qrcode";
import { mkdirSync } from "node:fs";

const url = process.argv[2] || "https://sahha-ai.vercel.app";
const opts = { width: 600, margin: 2, color: { dark: "#0b1020", light: "#ffffff" } };

for (const dir of ["public", "deck"]) {
  mkdirSync(dir, { recursive: true });
  await QRCode.toFile(`${dir}/qr.png`, url, opts);
  console.log(`✓ ${dir}/qr.png → ${url}`);
}
console.log("\nScan it: app loads, caches models, then runs fully offline. — SahhaAI");
