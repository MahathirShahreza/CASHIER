/**
 * Menyalin library browser (html5-qrcode, jsPDF, jsPDF-AutoTable, SheetJS XLSX)
 * dari node_modules ke www/vendor/ agar APK Android & Web bekerja 100% OFFLINE.
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const vendorDir = path.join(root, 'www', 'vendor');
fs.mkdirSync(vendorDir, { recursive: true });

const bundles = [
  {
    name: 'html5-qrcode.min.js',
    candidates: ['node_modules/html5-qrcode/html5-qrcode.min.js', 'node_modules/html5-qrcode/dist/html5-qrcode.min.js']
  },
  {
    name: 'jspdf.umd.min.js',
    candidates: ['node_modules/jspdf/dist/jspdf.umd.min.js', 'node_modules/jspdf/dist/jspdf.es.min.js']
  },
  {
    name: 'jspdf.plugin.autotable.min.js',
    candidates: ['node_modules/jspdf-autotable/dist/jspdf.plugin.autotable.min.js', 'node_modules/jspdf-autotable/dist/jspdf.plugin.autotable.js']
  },
  {
    name: 'xlsx.full.min.js',
    candidates: ['node_modules/xlsx/dist/xlsx.full.min.js', 'node_modules/xlsx/dist/xlsx.core.min.js']
  }
];

for (const item of bundles) {
  const found = item.candidates.find(p => fs.existsSync(path.join(root, p)));
  if (!found) {
    console.error(`[ERROR] Tidak menemukan bundle untuk ${item.name}`);
    process.exit(1);
  }
  const dst = path.join(vendorDir, item.name);
  fs.copyFileSync(path.join(root, found), dst);
  console.log(`[OK] Bundled ${item.name} (${(fs.statSync(dst).size / 1024).toFixed(1)} KB)`);
}
