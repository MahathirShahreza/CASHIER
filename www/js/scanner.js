/**
 * PRIMA HOUSEWARE — Live Camera Barcode & QR Scanner + Instant Product Analyzer
 */
(function (global) {
  'use strict';

  let qrInstance = null;
  let isScanning = false;
  let currentMode = 'analyze';
  let onDetectedCallback = null;
  let lastCode = '';
  let lastScanAt = 0;

  function playBeep() {
    try {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1480, ctx.currentTime);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } catch (_) {}
  }

  async function stopCamera() {
    if (qrInstance && isScanning) {
      try { await qrInstance.stop(); } catch (_) {}
      try { await qrInstance.clear(); } catch (_) {}
    }
    isScanning = false;
  }

  async function startCamera(statusEl) {
    await stopCamera();
    if (!global.Html5Qrcode) {
      if (statusEl) statusEl.textContent = 'Library kamera belum termuat. Gunakan kolom ketik kode manual di bawah.';
      return;
    }
    try {
      qrInstance = new global.Html5Qrcode('scanner-reader');
      if (statusEl) statusEl.textContent = 'Membuka kamera belakang HP...';
      await qrInstance.start(
        { facingMode: 'environment' },
        { fps: 12, qrbox: { width: 250, height: 150 }, aspectRatio: 1.4 },
        (decodedText) => {
          const now = Date.now();
          if (decodedText === lastCode && now - lastScanAt < 1600) return;
          lastCode = decodedText;
          lastScanAt = now;
          playBeep();
          if (navigator.vibrate) navigator.vibrate(70);
          if (typeof onDetectedCallback === 'function') onDetectedCallback(decodedText.trim(), currentMode);
        },
        () => {}
      );
      isScanning = true;
      if (statusEl) statusEl.textContent = 'Kamera aktif! Arahkan barcode / QR ke dalam kotak.';
    } catch (_) {
      if (statusEl) statusEl.textContent = 'Tidak dapat membuka kamera (pastikan izin Kamera aktif & HTTPS/APK). Anda tetap bisa ketik kode di bawah.';
    }
  }

  function computeProductAnalysis(product, transactions) {
    const buy = Number(product.buyPrice || 0);
    const sell = Number(product.sellPrice || 0);
    const unitProfit = sell - buy;
    const marginPct = sell > 0 ? ((unitProfit / sell) * 100) : 0;
    const stock = Number(product.stock || 0);
    const minStock = Number(product.minStock || 5);

    let totalSold = 0, totalRevenue = 0, totalProfitEarned = 0, lastSoldAt = null, sold30d = 0;
    const thirtyDaysAgo = Date.now() - 30 * 86400000;

    for (const tx of (transactions || [])) {
      if (tx.status === 'VOID') continue;
      for (const it of (tx.items || [])) {
        if (it.productId === product.id || (it.barcode && it.barcode === product.barcode)) {
          totalSold += Number(it.qty || 0);
          totalRevenue += Number(it.lineTotal || 0);
          totalProfitEarned += (Number(it.sellPrice || sell) - Number(it.buyPrice || buy)) * Number(it.qty || 0);
          if (!lastSoldAt || tx.createdAt > lastSoldAt) lastSoldAt = tx.createdAt;
          if (tx.createdAt >= thirtyDaysAgo) sold30d += Number(it.qty || 0);
        }
      }
    }

    let statusLabel = 'STOK AMAN', statusClass = 'badge-success', recommendation = 'Stok saat ini masih mencukupi untuk penjualan normal.', suggestedBuy = 0;
    if (stock <= 0) {
      statusLabel = 'STOK HABIS'; statusClass = 'badge-danger';
      suggestedBuy = Math.max(minStock * 2, sold30d, 10);
      recommendation = `Segera order ulang ke supplier (${product.supplierName || 'supplier terkait'}) sebanyak ±${suggestedBuy} pcs.`;
    } else if (stock <= minStock) {
      statusLabel = 'STOK MENIPIS'; statusClass = 'badge-warn';
      suggestedBuy = Math.max(minStock * 2 - stock, minStock);
      recommendation = `Masuk daftar belanjaan pagi jam 08:00. Disarankan restock ±${suggestedBuy} pcs.`;
    } else if (stock >= minStock * 5 && sold30d === 0) {
      recommendation = 'Stok melimpah (slow moving). Pertimbangkan promo atau bundling di kasir.';
    }

    return {
      buy, sell, unitProfit, marginPct, stock, minStock, statusLabel, statusClass,
      totalSold, sold30d, totalRevenue, totalProfitEarned, lastSoldAt,
      assetValue: stock * buy, potentialRevenue: stock * sell, suggestedBuy, recommendation
    };
  }

  global.PrimaScanner = {
    playBeep,
    computeProductAnalysis,
    open(mode, callback) {
      currentMode = mode || 'analyze';
      onDetectedCallback = callback;
      lastCode = ''; lastScanAt = 0;
      const modal = document.getElementById('modal-scanner');
      const titleEl = document.getElementById('scanner-modal-title');
      const statusEl = document.getElementById('scanner-status');
      const manualInput = document.getElementById('scanner-manual-input');
      const modeChips = modal.querySelectorAll('[data-scan-mode]');
      if (mode === 'fill') {
        titleEl.textContent = 'Scan Barcode untuk Kode Barang';
        modeChips.forEach(c => c.classList.add('hidden'));
      } else {
        titleEl.textContent = 'Scan Barcode / QR Kamera HP';
        modeChips.forEach(c => { c.classList.remove('hidden'); c.classList.toggle('active', c.dataset.scanMode === currentMode); });
      }
      if (manualInput) manualInput.value = '';
      modal.classList.remove('hidden');
      startCamera(statusEl);
    },
    setMode(mode) {
      currentMode = mode;
      document.querySelectorAll('[data-scan-mode]').forEach(c => c.classList.toggle('active', c.dataset.scanMode === mode));
    },
    async close() {
      await stopCamera();
      const modal = document.getElementById('modal-scanner');
      if (modal) modal.classList.add('hidden');
    }
  };
})(window);
