/**
 * PRIMA HOUSEWARE — Local Database Layer (IndexedDB + LocalStorage Fallback) & SQL Seed Exporter
 */
(function (global) {
  'use strict';

  const DB_NAME = 'PrimaHousewareDB';
  const DB_VERSION = 1;
  const STORE_NAME = 'state';
  const STATE_KEY = 'prima_state_v1';
  const LS_FALLBACK_KEY = 'prima_houseware_fallback_v1';

  const DEFAULT_SETTINGS = {
    storeName: 'PRIMA HOUSEWARE',
    storeAddress: 'Jl. Raya Perdagangan No. 88, Indonesia',
    storePhone: '0812-8800-9900',
    receiptFooter: 'Terima kasih telah berbelanja di PRIMA HOUSEWARE!',
    adminUsername: 'prima',
    adminPassword: 'houseware',
    notifEnabled: true,
    notifHour: 8,
    notifMinute: 0,
    syncUrl: '',
    autoSync: false,
    lastSyncAt: null,
    updatedAt: 1
  };

  function uid(prefix = 'ID') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  }

  function createSampleData() {
    const now = Date.now();
    const day = 86400000;
    const products = [
      { id: 'PRD_001', barcode: '8991001001011', name: 'Panci Kukus Stainless 24cm Susun 2', category: 'Peralatan Dapur', itemType: 'Panci Kukus', color: 'Silver', supplierName: 'CV Jaya Houseware', supplierPhone: '0812-1100-2211', supplierOrigin: 'Pasar Pagi Asemka, Jakarta', buyPrice: 78000, sellPrice: 115000, stock: 18, minStock: 5, notes: 'Stainless tebal 304, tutup kaca', photo: '', createdAt: now - 10 * day, updatedAt: now - 2 * day },
      { id: 'PRD_002', barcode: '8991001001028', name: 'Wajan Anti Lengket Marble 28cm', category: 'Peralatan Dapur', itemType: 'Wajan / Frypan', color: 'Hitam Marble', supplierName: 'CV Jaya Houseware', supplierPhone: '0812-1100-2211', supplierOrigin: 'Pasar Pagi Asemka, Jakarta', buyPrice: 62000, sellPrice: 95000, stock: 3, minStock: 6, notes: 'Bisa kompor gas & induksi', photo: '', createdAt: now - 10 * day, updatedAt: now - 1 * day },
      { id: 'PRD_003', barcode: '8991001001035', name: 'Rak Piring Wastafel 2 Susun Minimalis', category: 'Penyimpanan & Organizer', itemType: 'Rak Piring', color: 'Putih Cream', supplierName: 'Grosir Perabot Sentosa', supplierPhone: '0813-4455-6677', supplierOrigin: 'Glodok Lindeteves, Jakarta', buyPrice: 85000, sellPrice: 135000, stock: 2, minStock: 5, notes: 'Include tatakan air & tempat sendok', photo: '', createdAt: now - 9 * day, updatedAt: now - 1 * day },
      { id: 'PRD_004', barcode: '8991001001042', name: 'Container Box Serbaguna 45 Liter Roda', category: 'Penyimpanan & Organizer', itemType: 'Container Box', color: 'Transparan Biru', supplierName: 'PT Plastik Makmur', supplierPhone: '0815-7788-9900', supplierOrigin: 'Pabrik Tangerang', buyPrice: 48000, sellPrice: 75000, stock: 26, minStock: 8, notes: 'Plastik PP food grade, kuat ditumpuk', photo: '', createdAt: now - 8 * day, updatedAt: now - 3 * day },
      { id: 'PRD_005', barcode: '8991001001059', name: 'Termos Air Panas Vacuum 2 Liter', category: 'Peralatan Makan & Minum', itemType: 'Termos', color: 'Pastel Mint', supplierName: 'Distributor Sinar Baru', supplierPhone: '0818-2233-4455', supplierOrigin: 'Mangga Dua, Jakarta', buyPrice: 54000, sellPrice: 85000, stock: 0, minStock: 5, notes: 'Tahan panas 24 jam, tombol pencet', photo: '', createdAt: now - 8 * day, updatedAt: now - 1 * day },
      { id: 'PRD_006', barcode: '8991001001066', name: 'Set Pisau Dapur 6 in 1 + Gunting & Peeler', category: 'Peralatan Dapur', itemType: 'Set Pisau', color: 'Hitam Gold', supplierName: 'CV Jaya Houseware', supplierPhone: '0812-1100-2211', supplierOrigin: 'Pasar Pagi Asemka, Jakarta', buyPrice: 42000, sellPrice: 69000, stock: 14, minStock: 5, notes: 'Box magnet rapi, cocok untuk kado', photo: '', createdAt: now - 7 * day, updatedAt: now - 2 * day },
      { id: 'PRD_007', barcode: '8991001001073', name: 'Alat Pel Lantai Spin Mop Otomatis + Ember', category: 'Kebersihan Rumah', itemType: 'Alat Pel', color: 'Abu-Abu', supplierName: 'Grosir Perabot Sentosa', supplierPhone: '0813-4455-6677', supplierOrigin: 'Glodok Lindeteves, Jakarta', buyPrice: 68000, sellPrice: 105000, stock: 4, minStock: 6, notes: 'Bonus 2 kain microfiber', photo: '', createdAt: now - 6 * day, updatedAt: now - 1 * day },
      { id: 'PRD_008', barcode: '8991001001080', name: 'Botol Minum Olahraga 1 Liter Motivasi', category: 'Peralatan Makan & Minum', itemType: 'Tumbler / Botol', color: 'Gradasi Pink Biru', supplierName: 'Distributor Sinar Baru', supplierPhone: '0818-2233-4455', supplierOrigin: 'Mangga Dua, Jakarta', buyPrice: 19000, sellPrice: 35000, stock: 32, minStock: 10, notes: 'BPA Free, ada sedotan', photo: '', createdAt: now - 5 * day, updatedAt: now - 1 * day },
      { id: 'PRD_009', barcode: '8991001001097', name: 'Dispenser Beras 10 Kg Otomatis + Gelas Takar', category: 'Penyimpanan & Organizer', itemType: 'Dispenser Beras', color: 'Putih Abu', supplierName: 'PT Plastik Makmur', supplierPhone: '0815-7788-9900', supplierOrigin: 'Pabrik Tangerang', buyPrice: 52000, sellPrice: 82000, stock: 9, minStock: 4, notes: 'Anti kutu beras, desain ramping', photo: '', createdAt: now - 5 * day, updatedAt: now - 2 * day },
      { id: 'PRD_010', barcode: '8991001001103', name: 'Sapu & Pengki Lipat Set Anti Debu', category: 'Kebersihan Rumah', itemType: 'Sapu Set', color: 'Beige', supplierName: 'Grosir Perabot Sentosa', supplierPhone: '0813-4455-6677', supplierOrigin: 'Glodok Lindeteves, Jakarta', buyPrice: 34000, sellPrice: 55000, stock: 2, minStock: 6, notes: 'Gagang stainless ringan, ada sisir debu', photo: '', createdAt: now - 4 * day, updatedAt: now - 1 * day }
    ];

    const transactions = [
      { id: 'TX_001', invoiceNo: 'PHW-20261129-001', createdAt: now - 2 * day + 3600000, updatedAt: now - 2 * day + 3600000, cashier: 'prima', customerName: 'Ibu Rina', paymentMethod: 'Tunai', items: [{ productId: 'PRD_001', barcode: '8991001001011', name: 'Panci Kukus Stainless 24cm Susun 2', qty: 1, buyPrice: 78000, sellPrice: 115000, lineTotal: 115000 }, { productId: 'PRD_008', barcode: '8991001001080', name: 'Botol Minum Olahraga 1 Liter Motivasi', qty: 2, buyPrice: 19000, sellPrice: 35000, lineTotal: 70000 }], subtotal: 185000, discount: 5000, total: 180000, totalCost: 116000, profit: 64000, paid: 200000, change: 20000, status: 'COMPLETED' },
      { id: 'TX_002', invoiceNo: 'PHW-20261130-001', createdAt: now - 1 * day + 7200000, updatedAt: now - 1 * day + 7200000, cashier: 'prima', customerName: 'Pak Hendra', paymentMethod: 'QRIS', items: [{ productId: 'PRD_002', barcode: '8991001001028', name: 'Wajan Anti Lengket Marble 28cm', qty: 2, buyPrice: 62000, sellPrice: 95000, lineTotal: 190000 }, { productId: 'PRD_006', barcode: '8991001001066', name: 'Set Pisau Dapur 6 in 1 + Gunting & Peeler', qty: 1, buyPrice: 42000, sellPrice: 69000, lineTotal: 69000 }], subtotal: 259000, discount: 0, total: 259000, totalCost: 166000, profit: 93000, paid: 259000, change: 0, status: 'COMPLETED' },
      { id: 'TX_003', invoiceNo: 'PHW-TODAY-001', createdAt: now - 1800000, updatedAt: now - 1800000, cashier: 'prima', customerName: 'Umum', paymentMethod: 'Tunai', items: [{ productId: 'PRD_004', barcode: '8991001001042', name: 'Container Box Serbaguna 45 Liter Roda', qty: 2, buyPrice: 48000, sellPrice: 75000, lineTotal: 150000 }, { productId: 'PRD_010', barcode: '8991001001103', name: 'Sapu & Pengki Lipat Set Anti Debu', qty: 1, buyPrice: 34000, sellPrice: 55000, lineTotal: 55000 }], subtotal: 205000, discount: 0, total: 205000, totalCost: 130000, profit: 75000, paid: 210000, change: 5000, status: 'COMPLETED' }
    ];

    const stockLogs = [
      { id: 'LOG_001', productId: 'PRD_001', productName: 'Panci Kukus Stainless 24cm Susun 2', barcode: '8991001001011', changeType: 'IN', qtyBefore: 0, qtyChange: 18, qtyAfter: 18, reason: 'Stok awal dari CV Jaya Houseware', actor: 'prima', createdAt: now - 5 * day, updatedAt: now - 5 * day },
      { id: 'LOG_002', productId: 'PRD_004', productName: 'Container Box Serbaguna 45 Liter Roda', barcode: '8991001001042', changeType: 'SALE', qtyBefore: 28, qtyChange: -2, qtyAfter: 26, reason: 'Penjualan PHW-TODAY-001', actor: 'prima', createdAt: now - 1800000, updatedAt: now - 1800000 }
    ];

    return { products, transactions, stockLogs, settings: { ...DEFAULT_SETTINGS, updatedAt: now }, restockPlans: {} };
  }

  function openIDB() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) return reject(new Error('IndexedDB tidak tersedia'));
      const req = global.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbGet() {
    try {
      const db = await openIDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(STATE_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch (_) {
      const raw = localStorage.getItem(LS_FALLBACK_KEY);
      return raw ? JSON.parse(raw) : null;
    }
  }

  async function idbSet(data) {
    try {
      const db = await openIDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(data, STATE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (_) {
      try { localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(data)); } catch (__) {}
    }
  }

  function fmtRp(n) {
    const val = Math.round(Number(n) || 0);
    return (val < 0 ? '-' : '') + 'Rp ' + Math.abs(val).toLocaleString('id-ID');
  }
  function fmtDateKey(ts) {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function fmtDate(ts) { return new Date(ts).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }); }
  function fmtDateTime(ts) { return new Date(ts).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  function escapeHtml(str) { return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function sqlStr(v) { return (v === null || v === undefined) ? 'NULL' : "'" + String(v).replace(/'/g, "''") + "'"; }

  function generateSqlSeed(state) {
    const lines = [
      '-- PRIMA HOUSEWARE — Database SQL Seed Export',
      `-- Generated at: ${new Date().toISOString()}`,
      '-- Kompatibel: MySQL 8+, PostgreSQL 14+, SQLite 3, SQL Server\n',
      `CREATE TABLE IF NOT EXISTS products (id VARCHAR(64) PRIMARY KEY, barcode VARCHAR(100) NOT NULL, name VARCHAR(255) NOT NULL, category VARCHAR(100) NOT NULL, item_type VARCHAR(100), color VARCHAR(80), supplier_name VARCHAR(150), supplier_phone VARCHAR(60), supplier_origin VARCHAR(255), buy_price DECIMAL(14,2) DEFAULT 0, sell_price DECIMAL(14,2) DEFAULT 0, stock INT DEFAULT 0, min_stock INT DEFAULT 5, notes TEXT, created_at BIGINT, updated_at BIGINT);\n`,
      `CREATE TABLE IF NOT EXISTS transactions (id VARCHAR(64) PRIMARY KEY, invoice_no VARCHAR(64) NOT NULL, created_at BIGINT NOT NULL, cashier VARCHAR(80), customer_name VARCHAR(150), payment_method VARCHAR(40), subtotal DECIMAL(14,2), discount DECIMAL(14,2), total DECIMAL(14,2), total_cost DECIMAL(14,2), profit DECIMAL(14,2), paid DECIMAL(14,2), change_amount DECIMAL(14,2), status VARCHAR(30));\n`,
      `CREATE TABLE IF NOT EXISTS transaction_items (id VARCHAR(64) PRIMARY KEY, transaction_id VARCHAR(64) NOT NULL, product_id VARCHAR(64), barcode VARCHAR(100), product_name VARCHAR(255) NOT NULL, qty INT NOT NULL, buy_price DECIMAL(14,2), sell_price DECIMAL(14,2), line_total DECIMAL(14,2));\n`,
      `CREATE TABLE IF NOT EXISTS stock_logs (id VARCHAR(64) PRIMARY KEY, product_id VARCHAR(64) NOT NULL, product_name VARCHAR(255), barcode VARCHAR(100), change_type VARCHAR(40) NOT NULL, qty_before INT, qty_change INT, qty_after INT, reason VARCHAR(255), actor VARCHAR(80), created_at BIGINT);\n`
    ];
    for (const p of (state.products || []).filter(x => !x.deleted)) {
      lines.push(`INSERT INTO products (id, barcode, name, category, item_type, color, supplier_name, supplier_phone, supplier_origin, buy_price, sell_price, stock, min_stock, notes, created_at, updated_at) VALUES (${[sqlStr(p.id), sqlStr(p.barcode), sqlStr(p.name), sqlStr(p.category), sqlStr(p.itemType || ''), sqlStr(p.color || ''), sqlStr(p.supplierName || ''), sqlStr(p.supplierPhone || ''), sqlStr(p.supplierOrigin || ''), Number(p.buyPrice || 0), Number(p.sellPrice || 0), Number(p.stock || 0), Number(p.minStock || 5), sqlStr(p.notes || ''), Number(p.createdAt || Date.now()), Number(p.updatedAt || Date.now())].join(', ')});`);
    }
    for (const tx of (state.transactions || [])) {
      lines.push(`INSERT INTO transactions (id, invoice_no, created_at, cashier, customer_name, payment_method, subtotal, discount, total, total_cost, profit, paid, change_amount, status) VALUES (${[sqlStr(tx.id), sqlStr(tx.invoiceNo), Number(tx.createdAt || Date.now()), sqlStr(tx.cashier || 'prima'), sqlStr(tx.customerName || 'Umum'), sqlStr(tx.paymentMethod || 'Tunai'), Number(tx.subtotal || 0), Number(tx.discount || 0), Number(tx.total || 0), Number(tx.totalCost || 0), Number(tx.profit || 0), Number(tx.paid || 0), Number(tx.change || 0), sqlStr(tx.status || 'COMPLETED')].join(', ')});`);
      (tx.items || []).forEach((it, idx) => {
        lines.push(`INSERT INTO transaction_items (id, transaction_id, product_id, barcode, product_name, qty, buy_price, sell_price, line_total) VALUES (${[sqlStr(`${tx.id}_IT${idx + 1}`), sqlStr(tx.id), sqlStr(it.productId || ''), sqlStr(it.barcode || ''), sqlStr(it.name), Number(it.qty || 1), Number(it.buyPrice || 0), Number(it.sellPrice || 0), Number(it.lineTotal || 0)].join(', ')});`);
      });
    }
    for (const lg of (state.stockLogs || [])) {
      lines.push(`INSERT INTO stock_logs (id, product_id, product_name, barcode, change_type, qty_before, qty_change, qty_after, reason, actor, created_at) VALUES (${[sqlStr(lg.id), sqlStr(lg.productId), sqlStr(lg.productName || ''), sqlStr(lg.barcode || ''), sqlStr(lg.changeType || 'OPNAME'), Number(lg.qtyBefore || 0), Number(lg.qtyChange || 0), Number(lg.qtyAfter || 0), sqlStr(lg.reason || ''), sqlStr(lg.actor || 'prima'), Number(lg.createdAt || Date.now())].join(', ')});`);
    }
    return lines.join('\n') + '\n';
  }

  global.PrimaDB = {
    DEFAULT_SETTINGS, uid, fmtRp, fmtDateKey, fmtDate, fmtDateTime, escapeHtml, createSampleData, generateSqlSeed,
    async load() {
      let data = await idbGet();
      if (!data) { data = createSampleData(); await idbSet(data); }
      data.settings = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };
      data.products = Array.isArray(data.products) ? data.products : [];
      data.transactions = Array.isArray(data.transactions) ? data.transactions : [];
      data.stockLogs = Array.isArray(data.stockLogs) ? data.stockLogs : [];
      data.restockPlans = data.restockPlans || {};
      return data;
    },
    async save(state) { await idbSet(state); },
    mergeState(local, remote) {
      const mergeArr = (a = [], b = []) => {
        const map = new Map();
        for (const item of a) if (item && item.id) map.set(item.id, item);
        for (const item of b) {
          if (!item || !item.id) continue;
          const prev = map.get(item.id);
          if (!prev || (item.updatedAt || 0) >= (prev.updatedAt || 0)) map.set(item.id, item);
        }
        return Array.from(map.values());
      };
      const settings = (remote.settings && (remote.settings.updatedAt || 0) > (local.settings?.updatedAt || 0))
        ? { ...DEFAULT_SETTINGS, ...remote.settings, syncUrl: local.settings.syncUrl, autoSync: local.settings.autoSync }
        : local.settings;
      return { ...local, products: mergeArr(local.products, remote.products), transactions: mergeArr(local.transactions, remote.transactions), stockLogs: mergeArr(local.stockLogs, remote.stockLogs), settings };
    }
  };
})(window);
