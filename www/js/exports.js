/**
 * PRIMA HOUSEWARE — Export Engine (PDF, Excel .xlsx, SQL Seed, Backup JSON) + Android Native Share
 */
(function (global) {
  'use strict';

  function isNativeAndroid() {
    return !!(global.Capacitor && typeof global.Capacitor.isNativePlatform === 'function' && global.Capacitor.isNativePlatform());
  }
  function uint8ToBase64(bytes) {
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    return btoa(binary);
  }
  function stringToBase64(str) { return uint8ToBase64(new TextEncoder().encode(str)); }

  async function saveOrShareFile({ filename, mimeType, blob, base64, title }) {
    const FS = global.Capacitor?.Plugins?.Filesystem;
    const Share = global.Capacitor?.Plugins?.Share;
    if (isNativeAndroid() && FS && Share) {
      try {
        let b64 = base64;
        if (!b64 && blob) b64 = uint8ToBase64(new Uint8Array(await blob.arrayBuffer()));
        const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
        const res = await FS.writeFile({ path: safeName, data: b64, directory: 'CACHE' });
        await Share.share({ title: title || safeName, text: `${title || safeName} - PRIMA HOUSEWARE`, url: res.uri, dialogTitle: 'Simpan / Cetak / Bagikan File' });
        return true;
      } catch (err) {
        console.warn('Native Share gagal, fallback ke download browser:', err);
      }
    }
    let dlBlob = blob;
    if (!dlBlob && base64) {
      const bin = atob(base64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      dlBlob = new Blob([arr], { type: mimeType });
    }
    const url = URL.createObjectURL(dlBlob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 500);
    return true;
  }

  function getJsPDF() {
    if (global.jspdf && global.jspdf.jsPDF) return global.jspdf.jsPDF;
    if (global.jsPDF) return global.jsPDF;
    throw new Error('Library PDF (jsPDF) belum termuat.');
  }
  function dateStamp() {
    const d = new Date();
    return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  }

  global.PrimaExports = {
    async exportReceiptPDF(tx, settings) {
      const jsPDF = getJsPDF();
      const { fmtRp, fmtDateTime } = global.PrimaDB;
      const pageHeight = Math.max(125, 86 + (tx.items || []).length * 11.5);
      const doc = new jsPDF({ unit: 'mm', format: [80, pageHeight] });
      let y = 9;
      doc.setFont('courier', 'bold'); doc.setFontSize(12);
      doc.text((settings.storeName || 'PRIMA HOUSEWARE').toUpperCase(), 40, y, { align: 'center' }); y += 4.5;
      doc.setFont('courier', 'normal'); doc.setFontSize(7.8);
      if (settings.storeAddress) { const al = doc.splitTextToSize(settings.storeAddress, 70); doc.text(al, 40, y, { align: 'center' }); y += al.length * 3.5; }
      if (settings.storePhone) { doc.text(`Telp/WA: ${settings.storePhone}`, 40, y, { align: 'center' }); y += 4; }
      doc.text('----------------------------------------', 40, y, { align: 'center' }); y += 4;
      doc.text(`Nota   : ${tx.invoiceNo}`, 4, y); y += 3.7;
      doc.text(`Tanggal: ${fmtDateTime(tx.createdAt)}`, 4, y); y += 3.7;
      doc.text(`Kasir  : ${tx.cashier || 'prima'}`, 4, y); y += 3.7;
      doc.text(`Pelangg: ${tx.customerName || 'Umum'}`, 4, y); y += 3.7;
      doc.text(`Bayar  : ${tx.paymentMethod || 'Tunai'}`, 4, y); y += 3.7;
      doc.text('----------------------------------------', 40, y, { align: 'center' }); y += 4;
      for (const it of (tx.items || [])) {
        doc.setFont('courier', 'bold');
        const nm = doc.splitTextToSize(it.name, 72); doc.text(nm, 4, y); y += nm.length * 3.5;
        doc.setFont('courier', 'normal');
        doc.text(`${it.qty} x ${fmtRp(it.sellPrice)}`, 4, y); doc.text(fmtRp(it.lineTotal), 76, y, { align: 'right' }); y += 4.5;
      }
      doc.text('----------------------------------------', 40, y, { align: 'center' }); y += 4;
      doc.text('Subtotal', 4, y); doc.text(fmtRp(tx.subtotal), 76, y, { align: 'right' }); y += 4;
      if (tx.discount > 0) { doc.text('Diskon', 4, y); doc.text(`-${fmtRp(tx.discount)}`, 76, y, { align: 'right' }); y += 4; }
      doc.setFont('courier', 'bold'); doc.setFontSize(9.5);
      doc.text('TOTAL', 4, y); doc.text(fmtRp(tx.total), 76, y, { align: 'right' }); y += 4.8;
      doc.setFont('courier', 'normal'); doc.setFontSize(7.8);
      doc.text('Dibayar', 4, y); doc.text(fmtRp(tx.paid), 76, y, { align: 'right' }); y += 3.8;
      doc.text('Kembalian', 4, y); doc.text(fmtRp(tx.change), 76, y, { align: 'right' }); y += 5;
      doc.text('----------------------------------------', 40, y, { align: 'center' }); y += 4.5;
      doc.text(doc.splitTextToSize(settings.receiptFooter || 'Terima kasih telah berbelanja!', 70), 40, y, { align: 'center' });
      await saveOrShareFile({ filename: `Struk_${tx.invoiceNo}.pdf`, mimeType: 'application/pdf', base64: doc.output('datauristring').split(',')[1], title: `Struk ${tx.invoiceNo}` });
    },

    async exportRestockPDF(lowItems, restockPlans, settings) {
      const jsPDF = getJsPDF();
      const { fmtRp, fmtDateTime } = global.PrimaDB;
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      doc.setFillColor(15, 118, 110); doc.rect(0, 0, 210, 28, 'F');
      doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(16);
      doc.text(`${settings.storeName || 'PRIMA HOUSEWARE'} — DAFTAR BELANJAAN RESTOCK`, 14, 13);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
      doc.text(`Dicetak: ${fmtDateTime(Date.now())}  |  Jadwal Cek Stok Pagi 08:00 WIB`, 14, 21);

      let totalQty = 0, totalCost = 0;
      const rows = lowItems.map((p, idx) => {
        const qtyBuy = Number(restockPlans[p.id] ?? Math.max((p.minStock || 5) * 2 - (p.stock || 0), p.minStock || 5));
        const est = qtyBuy * (p.buyPrice || 0);
        totalQty += qtyBuy; totalCost += est;
        return [idx + 1, p.barcode, [p.name, [p.itemType, p.color].filter(Boolean).join(' • ')].filter(Boolean).join('\n'), [p.supplierName || '-', p.supplierPhone, p.supplierOrigin].filter(Boolean).join('\n'), `${p.stock} / min ${p.minStock}`, `${qtyBuy} pcs`, fmtRp(est), '[   ]'];
      });

      doc.autoTable({
        startY: 34,
        head: [['No', 'Kode', 'Nama Barang & Varian', 'Supplier / Asal Beli', 'Stok', 'Beli', 'Est. Modal', 'Cek']],
        body: rows,
        styles: { fontSize: 8.5, cellPadding: 2.8, valign: 'middle' },
        headStyles: { fillColor: [15, 118, 110], textColor: 255, fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        columnStyles: { 0: { halign: 'center', cellWidth: 9 }, 1: { cellWidth: 26 }, 4: { halign: 'center', cellWidth: 20 }, 5: { halign: 'center', cellWidth: 16, fontStyle: 'bold' }, 6: { halign: 'right', cellWidth: 26 }, 7: { halign: 'center', cellWidth: 13 } }
      });
      const finalY = (doc.lastAutoTable?.finalY || 40) + 8;
      doc.setTextColor(15, 23, 42); doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5);
      doc.text(`Total Item Perlu Dibeli : ${lowItems.length} barang (${totalQty} pcs)`, 14, finalY);
      doc.text(`Estimasi Total Modal   : ${fmtRp(totalCost)}`, 14, finalY + 6);
      await saveOrShareFile({ filename: `Daftar_Belanjaan_PRIMA_HOUSEWARE_${dateStamp()}.pdf`, mimeType: 'application/pdf', base64: doc.output('datauristring').split(',')[1], title: 'Daftar Belanjaan Stok Menipis' });
    },

    async exportInventoryPDF(products, settings) {
      const jsPDF = getJsPDF();
      const { fmtRp, fmtDateTime } = global.PrimaDB;
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      doc.setFillColor(15, 118, 110); doc.rect(0, 0, 297, 24, 'F');
      doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
      doc.text(`${settings.storeName || 'PRIMA HOUSEWARE'} — LAPORAN INVENTORY STOK`, 14, 12);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
      doc.text(`Dicetak: ${fmtDateTime(Date.now())}  |  Total SKU: ${products.length}`, 14, 19);
      let totalUnits = 0, totalAsset = 0;
      const rows = products.map((p, i) => {
        totalUnits += (p.stock || 0); totalAsset += (p.stock || 0) * (p.buyPrice || 0);
        return [i + 1, p.barcode, p.name, p.category, [p.itemType, p.color].filter(Boolean).join(' / ') || '-', p.supplierName || '-', fmtRp(p.buyPrice), fmtRp(p.sellPrice), p.stock, p.stock <= 0 ? 'HABIS' : (p.stock <= p.minStock ? 'MENIPIS' : 'AMAN')];
      });
      doc.autoTable({ startY: 30, head: [['No', 'Kode', 'Nama Barang', 'Kategori', 'Jenis / Warna', 'Supplier', 'Harga Beli', 'Harga Jual', 'Stok', 'Status']], body: rows, styles: { fontSize: 8.2, cellPadding: 2.5 }, headStyles: { fillColor: [15, 118, 110], textColor: 255 }, alternateRowStyles: { fillColor: [248, 250, 252] } });
      const fy = (doc.lastAutoTable?.finalY || 35) + 8;
      doc.setTextColor(15, 23, 42); doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
      doc.text(`Total Unit Stok: ${totalUnits} pcs   |   Total Nilai Modal Aset: ${fmtRp(totalAsset)}`, 14, fy);
      await saveOrShareFile({ filename: `Laporan_Inventory_PRIMA_HOUSEWARE_${dateStamp()}.pdf`, mimeType: 'application/pdf', base64: doc.output('datauristring').split(',')[1], title: 'Laporan Inventory PRIMA HOUSEWARE' });
    },

    async exportSalesReportPDF(transactions, periodLabel, settings) {
      const jsPDF = getJsPDF();
      const { fmtRp, fmtDateKey, fmtDateTime } = global.PrimaDB;
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const validTx = transactions.filter(t => t.status !== 'VOID');
      const totalSales = validTx.reduce((s, t) => s + (t.total || 0), 0);
      const totalProfit = validTx.reduce((s, t) => s + (t.profit || 0), 0);
      const totalItems = validTx.reduce((s, t) => s + (t.items || []).reduce((a, b) => a + b.qty, 0), 0);

      doc.setFillColor(15, 118, 110); doc.rect(0, 0, 210, 26, 'F');
      doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
      doc.text(`${settings.storeName || 'PRIMA HOUSEWARE'} — REKAP PENJUALAN`, 14, 12);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
      doc.text(`Periode: ${periodLabel}  |  Dicetak: ${fmtDateTime(Date.now())}`, 14, 19.5);
      doc.setTextColor(15, 23, 42); doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
      doc.text(`Omzet: ${fmtRp(totalSales)}   |   Estimasi Laba: ${fmtRp(totalProfit)}   |   Transaksi: ${validTx.length} (${totalItems} pcs)`, 14, 34);

      const dailyMap = {};
      for (const tx of validTx) {
        const k = fmtDateKey(tx.createdAt);
        if (!dailyMap[k]) dailyMap[k] = { date: k, count: 0, items: 0, sales: 0, profit: 0 };
        dailyMap[k].count += 1; dailyMap[k].items += (tx.items || []).reduce((a, b) => a + b.qty, 0);
        dailyMap[k].sales += (tx.total || 0); dailyMap[k].profit += (tx.profit || 0);
      }
      const dailyRows = Object.values(dailyMap).sort((a, b) => b.date.localeCompare(a.date)).map(d => [d.date, d.count, `${d.items} pcs`, fmtRp(d.sales), fmtRp(d.profit)]);
      doc.autoTable({ startY: 39, head: [['Tanggal', 'Jml Transaksi', 'Item Terjual', 'Total Omzet', 'Estimasi Laba']], body: dailyRows.length ? dailyRows : [['-', 0, '0 pcs', 'Rp 0', 'Rp 0']], styles: { fontSize: 9, cellPadding: 3 }, headStyles: { fillColor: [15, 118, 110], textColor: 255 } });

      const txStartY = (doc.lastAutoTable?.finalY || 50) + 10;
      doc.setFont('helvetica', 'bold'); doc.text('Rincian History Transaksi', 14, txStartY);
      const txRows = validTx.map(tx => [tx.invoiceNo, fmtDateTime(tx.createdAt), tx.customerName || 'Umum', tx.paymentMethod || 'Tunai', (tx.items || []).map(i => `${i.name} (${i.qty})`).join(', '), fmtRp(tx.total)]);
      doc.autoTable({ startY: txStartY + 3, head: [['No Nota', 'Waktu', 'Pelanggan', 'Bayar', 'Item', 'Total']], body: txRows.length ? txRows : [['-', '-', '-', '-', 'Tidak ada transaksi', 'Rp 0']], styles: { fontSize: 8, cellPadding: 2.3 }, headStyles: { fillColor: [30, 41, 59], textColor: 255 } });
      await saveOrShareFile({ filename: `Rekap_Penjualan_PRIMA_HOUSEWARE_${dateStamp()}.pdf`, mimeType: 'application/pdf', base64: doc.output('datauristring').split(',')[1], title: 'Rekap Penjualan PRIMA HOUSEWARE' });
    },

    async exportExcelWorkbook(state) {
      if (!global.XLSX) throw new Error('Library Excel (SheetJS) belum termuat.');
      const XLSX = global.XLSX;
      const { fmtDateKey, fmtDateTime } = global.PrimaDB;
      const wb = XLSX.utils.book_new();
      const activeProducts = (state.products || []).filter(p => !p.deleted);
      const invSheet = activeProducts.map(p => ({ 'Kode Barcode': p.barcode, 'Nama Barang': p.name, 'Kategori / Tipe': p.category, 'Jenis': p.itemType || '', 'Warna': p.color || '', 'Supplier': p.supplierName || '', 'Kontak Supplier': p.supplierPhone || '', 'Asal Ambil Barang': p.supplierOrigin || '', 'Harga Beli (Rp)': p.buyPrice || 0, 'Harga Jual (Rp)': p.sellPrice || 0, 'Laba per Pcs (Rp)': (p.sellPrice || 0) - (p.buyPrice || 0), 'Stok': p.stock || 0, 'Min Stok': p.minStock || 5, 'Status Stok': p.stock <= 0 ? 'HABIS' : (p.stock <= p.minStock ? 'MENIPIS' : 'AMAN'), 'Nilai Aset Modal (Rp)': (p.stock || 0) * (p.buyPrice || 0), 'Catatan': p.notes || '' }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(invSheet.length ? invSheet : [{ Info: 'Belum ada produk' }]), 'Inventory');

      const lowSheet = activeProducts.filter(p => p.stock <= p.minStock).map(p => {
        const qtyBuy = Number(state.restockPlans?.[p.id] ?? Math.max((p.minStock || 5) * 2 - (p.stock || 0), p.minStock || 5));
        return { 'Kode': p.barcode, 'Nama Barang': p.name, 'Jenis / Warna': [p.itemType, p.color].filter(Boolean).join(' / '), 'Supplier': p.supplierName || '-', 'Kontak Supplier': p.supplierPhone || '-', 'Asal Beli': p.supplierOrigin || '-', 'Stok Sisa': p.stock, 'Min Stok': p.minStock, 'Rencana Beli (Qty)': qtyBuy, 'Harga Beli (Rp)': p.buyPrice, 'Estimasi Modal (Rp)': qtyBuy * (p.buyPrice || 0) };
      });
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(lowSheet.length ? lowSheet : [{ Info: 'Semua stok aman' }]), 'Daftar Belanjaan');

      const validTx = (state.transactions || []).filter(t => t.status !== 'VOID');
      const txSheet = validTx.map(t => ({ 'No Nota': t.invoiceNo, 'Tanggal & Jam': fmtDateTime(t.createdAt), 'Kasir': t.cashier || 'prima', 'Pelanggan': t.customerName || 'Umum', 'Metode Bayar': t.paymentMethod || 'Tunai', 'Daftar Item': (t.items || []).map(i => `${i.name} x${i.qty}`).join('; '), 'Subtotal (Rp)': t.subtotal || 0, 'Diskon (Rp)': t.discount || 0, 'Total Bayar (Rp)': t.total || 0, 'Estimasi Laba (Rp)': t.profit || 0 }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(txSheet.length ? txSheet : [{ Info: 'Belum ada transaksi' }]), 'History Transaksi');

      const dailyMap = {};
      for (const tx of validTx) {
        const k = fmtDateKey(tx.createdAt);
        if (!dailyMap[k]) dailyMap[k] = { Tanggal: k, 'Jml Transaksi': 0, 'Total Item': 0, 'Total Omzet (Rp)': 0, 'Estimasi Laba (Rp)': 0 };
        dailyMap[k]['Jml Transaksi'] += 1; dailyMap[k]['Total Item'] += (tx.items || []).reduce((a, b) => a + b.qty, 0);
        dailyMap[k]['Total Omzet (Rp)'] += (tx.total || 0); dailyMap[k]['Estimasi Laba (Rp)'] += (tx.profit || 0);
      }
      const dailyRows = Object.values(dailyMap).sort((a, b) => b.Tanggal.localeCompare(a.Tanggal));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dailyRows.length ? dailyRows : [{ Info: 'Belum ada rekap' }]), 'Rekap Harian');

      const logSheet = (state.stockLogs || []).map(l => ({ 'Waktu': fmtDateTime(l.createdAt), 'Kode': l.barcode || '', 'Nama Barang': l.productName || '', 'Tipe': l.changeType, 'Stok Sebelum': l.qtyBefore, 'Perubahan': l.qtyChange, 'Stok Sesudah': l.qtyAfter, 'Catatan': l.reason || '', 'Admin': l.actor || 'prima' }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(logSheet.length ? logSheet : [{ Info: 'Belum ada log stok' }]), 'Riwayat Stok');

      await saveOrShareFile({ filename: `PRIMA_HOUSEWARE_Data_${dateStamp()}.xlsx`, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', base64: XLSX.write(wb, { bookType: 'xlsx', type: 'base64' }), title: 'Export Excel PRIMA HOUSEWARE' });
    },

    async exportSqlSeed(state) {
      await saveOrShareFile({ filename: `prima_houseware_seed_${dateStamp()}.sql`, mimeType: 'application/sql', base64: stringToBase64(global.PrimaDB.generateSqlSeed(state)), title: 'SQL Seed PRIMA HOUSEWARE' });
    },

    async exportJsonBackup(state) {
      const payload = JSON.stringify({ app: 'PRIMA HOUSEWARE', exportedAt: new Date().toISOString(), data: state }, null, 2);
      await saveOrShareFile({ filename: `prima_houseware_backup_${dateStamp()}.json`, mimeType: 'application/json', base64: stringToBase64(payload), title: 'Backup JSON PRIMA HOUSEWARE' });
    }
  };
})(window);
