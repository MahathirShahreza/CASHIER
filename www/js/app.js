/**
 * PRIMA HOUSEWARE — Main Application Controller
 */
(function (global) {
  'use strict';

  const { fmtRp, fmtDateKey, fmtDate, fmtDateTime, escapeHtml, uid } = global.PrimaDB;
  let state = null, currentView = 'dashboard', cart = [], invStockFilter = 'all', repPeriod = 'today', repSubTab = 'daily', editingPhotoDataUrl = '', activeReceiptTx = null, syncInFlight = false;

  const VIEW_TITLES = {
    dashboard: 'Dashboard', pos: 'Kasir (POS)', inventory: 'Inventory & Stok',
    restock: 'Belanja & Notif 08:00', reports: 'Rekap & History', sync: 'Sync, DB & Pengaturan'
  };

  function $(id) { return document.getElementById(id); }
  function toast(message, type = 'info') {
    const box = $('toast-container'); if (!box) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`; el.textContent = message; box.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity 0.25s'; setTimeout(() => el.remove(), 260); }, 3200);
  }

  function activeProducts() { return (state?.products || []).filter(p => !p.deleted); }
  function lowStockProducts() { return activeProducts().filter(p => Number(p.stock || 0) <= Number(p.minStock || 5)).sort((a, b) => Number(a.stock || 0) - Number(b.stock || 0)); }
  function validTransactions() { return (state?.transactions || []).filter(t => t.status !== 'VOID'); }

  function setSyncPill(status, label) {
    const pill = $('topbar-sync-pill'), txt = $('topbar-sync-text');
    if (!pill || !txt) return;
    pill.classList.remove('online', 'syncing');
    if (status === 'online') pill.classList.add('online');
    if (status === 'syncing') pill.classList.add('syncing');
    txt.textContent = label;
  }

  async function runSilentAutoSync() {
    if (syncInFlight) return;
    syncInFlight = true; setSyncPill('syncing', 'Menyinkronkan...');
    try { state = await global.PrimaSync.syncNow(state); setSyncPill('online', 'WiFi Tersinkron'); renderCurrentView(); }
    catch (_) { setSyncPill('offline', 'Lokal HP'); }
    finally { syncInFlight = false; }
  }

  async function persistAndSync(triggerAutoSync = true) {
    await global.PrimaDB.save(state);
    updateLowBadges();
    global.PrimaSync.scheduleDaily8AM(state).catch(() => {});
    if (triggerAutoSync && state.settings?.autoSync && state.settings?.syncUrl) runSilentAutoSync();
  }

  function compressImageFile(file, maxDim = 480, quality = 0.72) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader(); reader.onerror = reject;
      reader.onload = () => {
        const img = new Image(); img.onerror = reject;
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) { height = Math.round((height * maxDim) / width); width = maxDim; }
            else { width = Math.round((width * maxDim) / height); height = maxDim; }
          }
          const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
          canvas.getContext('2d').drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function updateStoreBranding() {
    const sb = $('sidebar-store-name'); if (sb) sb.textContent = state.settings?.storeName || 'PRIMA HOUSEWARE';
    const su = $('sidebar-user'); if (su) su.textContent = state.settings?.adminUsername || 'prima';
  }

  function updateLowBadges() {
    const cnt = lowStockProducts().length;
    [$('sidebar-low-badge'), $('bnav-low-badge')].forEach(el => {
      if (!el) return;
      if (cnt > 0) { el.textContent = cnt; el.classList.remove('hidden'); } else { el.classList.add('hidden'); }
    });
  }

  function isLoggedIn() { return sessionStorage.getItem('prima_auth') === '1' || localStorage.getItem('prima_auth_remember') === '1'; }
  function showApp() {
    $('login-screen').classList.add('hidden'); $('app-shell').classList.remove('hidden');
    updateStoreBranding(); updateLowBadges(); switchView('dashboard');
    global.PrimaSync.scheduleDaily8AM(state).then(res => { const st = $('notif-status-text'); if (st && res?.message) st.textContent = res.message; });
    if (state.settings?.syncUrl && state.settings?.autoSync) runSilentAutoSync();
    else setSyncPill('offline', state.settings?.syncUrl ? 'WiFi Siap Sync' : 'Lokal HP');
  }
  function logout() {
    sessionStorage.removeItem('prima_auth'); localStorage.removeItem('prima_auth_remember');
    $('app-shell').classList.add('hidden'); $('login-screen').classList.remove('hidden'); $('login-password').value = '';
    toast('Berhasil keluar dari sesi admin.', 'info');
  }

  function switchView(view) {
    if (!VIEW_TITLES[view]) view = 'dashboard';
    currentView = view; $('page-title').textContent = VIEW_TITLES[view];
    document.querySelectorAll('.view-section').forEach(sec => sec.classList.toggle('hidden', sec.id !== `view-${view}`));
    document.querySelectorAll('[data-view]').forEach(btn => btn.classList.toggle('active', btn.dataset.view === view));
    renderCurrentView(); window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function renderCurrentView() {
    if (currentView === 'dashboard') renderDashboard();
    else if (currentView === 'pos') renderPOS();
    else if (currentView === 'inventory') renderInventory();
    else if (currentView === 'restock') renderRestock();
    else if (currentView === 'reports') renderReports();
    else if (currentView === 'sync') renderSyncSettings();
  }

  function renderDashboard() {
    const prods = activeProducts(), lows = lowStockProducts(), todayKey = fmtDateKey(Date.now());
    const todayTx = validTransactions().filter(t => fmtDateKey(t.createdAt) === todayKey);
    const todaySales = todayTx.reduce((s, t) => s + (t.total || 0), 0);
    const todayProfit = todayTx.reduce((s, t) => s + (t.profit || 0), 0);
    const todayItems = todayTx.reduce((s, t) => s + (t.items || []).reduce((a, b) => a + b.qty, 0), 0);
    const totalUnits = prods.reduce((s, p) => s + Number(p.stock || 0), 0);
    const totalAsset = prods.reduce((s, p) => s + Number(p.stock || 0) * Number(p.buyPrice || 0), 0);

    $('kpi-today-sales').textContent = fmtRp(todaySales);
    $('kpi-today-tx').textContent = `${todayTx.length} transaksi hari ini`;
    $('kpi-today-profit').textContent = fmtRp(todayProfit);
    $('kpi-today-items').textContent = `${todayItems} pcs terjual`;
    $('kpi-total-products').textContent = `${prods.length} Barang`;
    $('kpi-total-units').textContent = `${totalUnits} pcs • Modal ${fmtRp(totalAsset)}`;
    $('kpi-low-count').textContent = `${lows.length} Barang`;

    const banner = $('dash-low-banner');
    if (lows.length > 0) {
      banner.classList.remove('hidden');
      const names = lows.slice(0, 3).map(p => `${p.name} (${p.stock})`).join(', ');
      $('dash-low-banner-text').textContent = `${lows.length} barang stok sedikit/habis: ${names}${lows.length > 3 ? ` +${lows.length - 3} lainnya` : ''}.`;
    } else banner.classList.add('hidden');

    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = fmtDateKey(d.getTime());
      const lbl = d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
      const sum = validTransactions().filter(t => fmtDateKey(t.createdAt) === key).reduce((s, t) => s + (t.total || 0), 0);
      days.push({ key, lbl, sum });
    }
    const maxVal = Math.max(...days.map(d => d.sum), 100000);
    const svgW = 520, svgH = 195, barW = 46, gap = 22, startX = 24, chartH = 132, baseY = 160;
    const barsHtml = days.map((d, idx) => {
      const h = Math.max(4, Math.round((d.sum / maxVal) * chartH));
      const x = startX + idx * (barW + gap), y = baseY - h;
      const valShort = d.sum >= 1000000 ? `${(d.sum / 1000000).toFixed(1)}jt` : (d.sum >= 1000 ? `${Math.round(d.sum / 1000)}rb` : `${d.sum}`);
      return `<rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="7" fill="${idx === 6 ? '#0F766E' : '#5EEAD4'}"></rect><text x="${x + barW / 2}" y="${y - 6}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#334155">${valShort}</text><text x="${x + barW / 2}" y="${baseY + 18}" text-anchor="middle" font-size="11" font-weight="600" fill="#64748B">${d.lbl}</text>`;
    }).join('');
    $('dash-sales-chart').innerHTML = `<svg viewBox="0 0 ${svgW} ${svgH}" style="width:100%;max-width:560px;height:auto;display:block;margin:0 auto;"><line x1="12" y1="${baseY}" x2="${svgW - 12}" y2="${baseY}" stroke="#CBD5E1" stroke-width="1.5" />${barsHtml}</svg>`;

    const lowEl = $('dash-low-list');
    lowEl.innerHTML = !lows.length
      ? `<div style="padding:24px;text-align:center;color:var(--success);font-weight:700;">Semua stok barang dalam kondisi aman!</div>`
      : lows.slice(0, 6).map(p => `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid var(--border);"><div style="min-width:0;"><div class="fw-bold" style="font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(p.name)}</div><div class="text-muted" style="font-size:12px;">${escapeHtml(p.supplierName || 'Supplier belum diisi')} • Kode ${escapeHtml(p.barcode)}</div></div><div style="display:flex;align-items:center;gap:8px;flex-shrink:0;"><span class="badge ${p.stock <= 0 ? 'badge-danger' : 'badge-warn'} num">Stok: ${p.stock}</span><button class="btn btn-sm btn-outline" data-quick-analyze-id="${p.id}">Cek</button></div></div>`).join('');
  }

  function renderPOS() {
    const prods = activeProducts(), catSel = $('pos-category-filter'), prevCat = catSel.value;
    const cats = [...new Set(prods.map(p => p.category).filter(Boolean))].sort();
    catSel.innerHTML = `<option value="">Semua Kategori</option>` + cats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    catSel.value = cats.includes(prevCat) ? prevCat : '';
    const q = ($('pos-search').value || '').trim().toLowerCase(), cat = catSel.value;
    const filtered = prods.filter(p => (!cat || p.category === cat) && (!q || [p.name, p.barcode, p.itemType, p.color, p.category].some(v => String(v || '').toLowerCase().includes(q))));
    const grid = $('pos-catalog');
    grid.innerHTML = !filtered.length
      ? `<div style="grid-column:1/-1;text-align:center;padding:30px;color:var(--text-muted);">Barang tidak ditemukan.</div>`
      : filtered.map(p => {
          const out = p.stock <= 0;
          const imgHtml = p.photo ? `<img src="${p.photo}" alt="${escapeHtml(p.name)}" />` : `<span>${escapeHtml((p.itemType || p.category || 'ITEM').slice(0, 14))}</span>`;
          const stockBadge = out ? `<span class="badge badge-danger">Habis</span>` : (p.stock <= p.minStock ? `<span class="badge badge-warn">Stok ${p.stock}</span>` : `<span class="badge badge-success">Stok ${p.stock}</span>`);
          return `<div class="pos-item ${out ? 'disabled' : ''}" data-pos-add="${p.id}"><div class="pos-item-img">${imgHtml}</div><div class="pos-item-name">${escapeHtml(p.name)}</div><div class="pos-item-meta">${escapeHtml([p.color, p.barcode].filter(Boolean).join(' • '))}</div><div class="pos-item-bottom"><div class="pos-item-price num">${fmtRp(p.sellPrice)}</div>${stockBadge}</div></div>`;
        }).join('');
    renderCart();
  }

  function addToCartByProduct(p) {
    if (!p) return;
    if (p.stock <= 0) { toast(`Stok "${p.name}" sedang HABIS (0 pcs).`, 'error'); return; }
    const existing = cart.find(c => c.productId === p.id);
    if (existing) {
      if (existing.qty >= p.stock) { toast(`Stok maksimal "${p.name}" hanya ${p.stock} pcs.`, 'warn'); return; }
      existing.qty += 1;
    } else {
      cart.push({ productId: p.id, barcode: p.barcode, name: p.name, buyPrice: Number(p.buyPrice || 0), sellPrice: Number(p.sellPrice || 0), qty: 1, maxStock: Number(p.stock || 0) });
    }
    global.PrimaScanner.playBeep();
    renderCart();
  }

  function renderCart() {
    const list = $('pos-cart-list');
    $('cart-count-badge').textContent = `${cart.reduce((s, i) => s + i.qty, 0)} item`;
    list.innerHTML = !cart.length
      ? `<div style="text-align:center;padding:24px 10px;color:var(--text-muted);font-size:13.5px;">Keranjang kosong.<br/>Ketuk barang di katalog atau scan barcode.</div>`
      : cart.map((it, idx) => `<div class="cart-row"><div style="min-width:0;flex:1;"><div class="cart-row-name">${escapeHtml(it.name)}</div><div class="cart-row-price num">${fmtRp(it.sellPrice)} × ${it.qty} = <strong>${fmtRp(it.sellPrice * it.qty)}</strong></div></div><div class="qty-ctrl"><button type="button" class="qty-btn" data-cart-dec="${idx}">−</button><span class="qty-val num">${it.qty}</span><button type="button" class="qty-btn" data-cart-inc="${idx}">+</button><button type="button" class="qty-btn" style="color:var(--danger);border-color:#FECACA;" data-cart-del="${idx}">×</button></div></div>`).join('');
    updateCartTotals();
  }

  function updateCartTotals() {
    const subtotal = cart.reduce((s, i) => s + i.sellPrice * i.qty, 0);
    const discount = Math.max(0, Math.min(subtotal, Number($('pos-discount').value || 0)));
    const total = Math.max(0, subtotal - discount);
    const paid = Number($('pos-paid').value || 0);
    const change = paid - total;
    $('cart-subtotal').textContent = fmtRp(subtotal);
    $('cart-discount-disp').textContent = `- ${fmtRp(discount)}`;
    $('cart-total').textContent = fmtRp(total);
    $('cart-change').textContent = change >= 0 ? fmtRp(change) : `Kurang ${fmtRp(Math.abs(change))}`;
    $('cart-change').className = `num ${change >= 0 ? 'text-success' : 'text-danger'}`;
    return { subtotal, discount, total, paid, change };
  }

  async function checkoutPOS() {
    if (!cart.length) { toast('Keranjang masih kosong!', 'warn'); return; }
    const { subtotal, discount, total } = updateCartTotals();
    const paymentMethod = $('pos-payment').value || 'Tunai';
    let paid = Number($('pos-paid').value || 0);
    if (paymentMethod !== 'Tunai' && paid === 0) { paid = total; $('pos-paid').value = total; }
    if (paid < total) { toast(`Uang dibayar masih kurang ${fmtRp(total - paid)}.`, 'error'); return; }

    const now = Date.now(), d = new Date(now);
    const invoiceNo = `PHW-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String((state.transactions.length || 0) + 1).padStart(3, '0')}`;
    let totalCost = 0; const txItems = [];
    for (const item of cart) {
      const prod = state.products.find(p => p.id === item.productId);
      if (prod) {
        const before = Number(prod.stock || 0); prod.stock = Math.max(0, before - item.qty); prod.updatedAt = now;
        state.stockLogs.unshift({ id: uid('LOG'), productId: prod.id, productName: prod.name, barcode: prod.barcode, changeType: 'SALE', qtyBefore: before, qtyChange: -item.qty, qtyAfter: prod.stock, reason: `Penjualan ${invoiceNo}`, actor: state.settings.adminUsername || 'prima', createdAt: now, updatedAt: now });
      }
      totalCost += item.buyPrice * item.qty;
      txItems.push({ productId: item.productId, barcode: item.barcode, name: item.name, qty: item.qty, buyPrice: item.buyPrice, sellPrice: item.sellPrice, lineTotal: item.sellPrice * item.qty });
    }

    const tx = { id: uid('TX'), invoiceNo, createdAt: now, updatedAt: now, cashier: state.settings.adminUsername || 'prima', customerName: ($('pos-customer').value || '').trim() || 'Umum', paymentMethod, items: txItems, subtotal, discount, total, totalCost, profit: total - totalCost, paid, change: paid - total, status: 'COMPLETED' };
    state.transactions.unshift(tx); cart = []; $('pos-discount').value = 0; $('pos-paid').value = 0; $('pos-customer').value = '';
    await persistAndSync(true); renderPOS();
    toast(`Transaksi ${invoiceNo} berhasil disimpan!`, 'success');
    openReceiptModal(tx);
  }

  function renderInventory() {
    const prods = activeProducts(), catSel = $('inv-cat-filter'), supSel = $('inv-supplier-filter');
    const prevCat = catSel.value, prevSup = supSel.value;
    const cats = [...new Set(prods.map(p => p.category).filter(Boolean))].sort();
    const sups = [...new Set(prods.map(p => p.supplierName).filter(Boolean))].sort();
    catSel.innerHTML = `<option value="">Semua Kategori</option>` + cats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    supSel.innerHTML = `<option value="">Semua Supplier</option>` + sups.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
    catSel.value = cats.includes(prevCat) ? prevCat : ''; supSel.value = sups.includes(prevSup) ? prevSup : '';

    const q = ($('inv-search').value || '').trim().toLowerCase(), cat = catSel.value, sup = supSel.value, sortBy = $('inv-sort').value || 'stock_asc';
    let list = prods.filter(p => {
      if (cat && p.category !== cat) return false;
      if (sup && p.supplierName !== sup) return false;
      if (invStockFilter === 'out' && p.stock > 0) return false;
      if (invStockFilter === 'low' && !(p.stock > 0 && p.stock <= p.minStock)) return false;
      if (invStockFilter === 'ok' && p.stock <= p.minStock) return false;
      if (!q) return true;
      return [p.name, p.barcode, p.category, p.itemType, p.color, p.supplierName, p.supplierOrigin].some(v => String(v || '').toLowerCase().includes(q));
    });
    list.sort((a, b) => {
      if (sortBy === 'stock_asc') return Number(a.stock || 0) - Number(b.stock || 0);
      if (sortBy === 'stock_desc') return Number(b.stock || 0) - Number(a.stock || 0);
      if (sortBy === 'name_asc') return String(a.name).localeCompare(String(b.name));
      if (sortBy === 'price_desc') return Number(b.sellPrice || 0) - Number(a.sellPrice || 0);
      if (sortBy === 'price_asc') return Number(a.sellPrice || 0) - Number(b.sellPrice || 0);
      return Number(b.updatedAt || 0) - Number(a.updatedAt || 0);
    });

    $('inv-result-count').textContent = `${list.length} barang`;
    const grid = $('inv-list');
    if (!list.length) { grid.innerHTML = `<div class="card" style="grid-column:1/-1;text-align:center;padding:34px;color:var(--text-muted);">Tidak ada barang yang cocok dengan filter saat ini.</div>`; return; }

    grid.innerHTML = list.map(p => {
      const isOut = p.stock <= 0, isLow = !isOut && p.stock <= p.minStock;
      const stockBadge = isOut ? `<span class="badge badge-danger">HABIS (0)</span>` : (isLow ? `<span class="badge badge-warn">MENIPIS (${p.stock})</span>` : `<span class="badge badge-success">AMAN (${p.stock})</span>`);
      const margin = p.sellPrice > 0 ? Math.round(((Number(p.sellPrice) - Number(p.buyPrice || 0)) / Number(p.sellPrice)) * 100) : 0;
      const thumb = p.photo ? `<img src="${p.photo}" alt="${escapeHtml(p.name)}" />` : `<span>${escapeHtml((p.itemType || 'FOTO').slice(0, 10))}</span>`;
      return `<div class="inv-card ${isOut ? 'out' : (isLow ? 'low' : '')}"><div class="inv-top"><div class="prod-thumb">${thumb}</div><div class="inv-info"><div style="display:flex;justify-content:space-between;align-items:center;gap:6px;"><span class="inv-code">${escapeHtml(p.barcode)}</span>${stockBadge}</div><div class="inv-name">${escapeHtml(p.name)}</div><div class="inv-tags"><span class="badge badge-teal">${escapeHtml(p.category || 'Umum')}</span>${p.itemType ? `<span class="badge badge-neutral">${escapeHtml(p.itemType)}</span>` : ''}${p.color ? `<span class="badge badge-info">${escapeHtml(p.color)}</span>` : ''}</div></div></div><div class="inv-metrics"><div><div class="inv-metric-lbl">Harga Beli</div><div class="inv-metric-val num">${fmtRp(p.buyPrice)}</div></div><div><div class="inv-metric-lbl">Harga Jual</div><div class="inv-metric-val num text-primary">${fmtRp(p.sellPrice)}</div></div><div><div class="inv-metric-lbl">Margin</div><div class="inv-metric-val num text-success">${margin}%</div></div></div><div class="inv-supplier"><strong>Supplier:</strong><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(p.supplierName || 'Belum diisi')}${p.supplierOrigin ? ` • ${escapeHtml(p.supplierOrigin)}` : ''}</span></div><div class="inv-actions"><button class="btn btn-sm btn-soft" data-inv-analyze="${p.id}">Analisis</button><button class="btn btn-sm btn-primary" data-inv-stock="${p.id}">Atur Stok</button><button class="btn btn-sm btn-outline" data-inv-edit="${p.id}">Edit</button><button class="btn btn-sm btn-danger-soft" data-inv-del="${p.id}">Hapus</button></div></div>`;
    }).join('');
  }

  function renderRestock() {
    const lows = lowStockProducts();
    $('notif-enabled-toggle').checked = state.settings?.notifEnabled !== false;
    $('notif-platform-badge').textContent = global.PrimaSync.isNativeAndroid() ? 'Android Native Alarm' : 'Mode Web Browser';
    let totalQty = 0, totalCost = 0;
    const rowsHtml = lows.map((p, idx) => {
      const defBuy = Math.max((p.minStock || 5) * 2 - (p.stock || 0), p.minStock || 5);
      const buyQty = Number(state.restockPlans[p.id] ?? defBuy);
      const estCost = buyQty * Number(p.buyPrice || 0);
      totalQty += buyQty; totalCost += estCost;
      return `<tr><td class="num">${idx + 1}</td><td><div class="fw-bold">${escapeHtml(p.name)}</div><div class="text-muted" style="font-size:12px;">${escapeHtml(p.barcode)} • ${escapeHtml([p.itemType, p.color].filter(Boolean).join(' / ') || '-')}</div></td><td><div class="fw-600">${escapeHtml(p.supplierName || '-')}</div><div class="text-muted" style="font-size:12px;">${escapeHtml([p.supplierPhone, p.supplierOrigin].filter(Boolean).join(' • ') || '-')}</div></td><td class="num"><span class="badge ${p.stock <= 0 ? 'badge-danger' : 'badge-warn'}">${p.stock} / min ${p.minStock}</span></td><td><input type="number" min="1" value="${buyQty}" data-restock-qty="${p.id}" class="form-control num" style="width:82px;padding:6px 8px;font-size:13.5px;" /></td><td class="num fw-bold">${fmtRp(estCost)}</td><td><button class="btn btn-sm btn-success" data-restock-receive="${p.id}">+ Terima Stok</button></td></tr>`;
    }).join('');
    $('restock-sku-count').textContent = `${lows.length} Item`;
    $('restock-qty-total').textContent = `${totalQty} Pcs`;
    $('restock-est-cost').textContent = fmtRp(totalCost);
    $('restock-table-wrap').innerHTML = !lows.length
      ? `<div style="padding:28px;text-align:center;color:var(--success);font-weight:700;">Hebat! Semua barang stoknya di atas batas minimum.</div>`
      : `<table class="data-table"><thead><tr><th>#</th><th>Barang</th><th>Supplier &amp; Asal Beli</th><th>Sisa Stok</th><th>Rencana Beli</th><th>Est. Modal</th><th>Aksi</th></tr></thead><tbody>${rowsHtml}</tbody></table>`;
  }

  function getFilteredReportTransactions() {
    const fromVal = $('rep-date-from').value, toVal = $('rep-date-to').value, q = ($('rep-search').value || '').trim().toLowerCase();
    return (state.transactions || []).filter(tx => {
      const k = fmtDateKey(tx.createdAt);
      if (fromVal && k < fromVal) return false;
      if (toVal && k > toVal) return false;
      if (q && ![tx.invoiceNo, tx.customerName, tx.paymentMethod, ...(tx.items || []).map(i => `${i.name} ${i.barcode}`)].join(' ').toLowerCase().includes(q)) return false;
      return true;
    }).sort((a, b) => b.createdAt - a.createdAt);
  }

  function applyReportPeriod(period) {
    repPeriod = period;
    document.querySelectorAll('[data-period]').forEach(c => c.classList.toggle('active', c.dataset.period === period));
    const now = new Date(), today = fmtDateKey(now.getTime());
    if (period === 'today') { $('rep-date-from').value = today; $('rep-date-to').value = today; }
    else if (period === 'yesterday') { const y = fmtDateKey(now.getTime() - 86400000); $('rep-date-from').value = y; $('rep-date-to').value = y; }
    else if (period === '7d') { $('rep-date-from').value = fmtDateKey(now.getTime() - 6 * 86400000); $('rep-date-to').value = today; }
    else if (period === 'month') { $('rep-date-from').value = fmtDateKey(new Date(now.getFullYear(), now.getMonth(), 1).getTime()); $('rep-date-to').value = today; }
    else { $('rep-date-from').value = ''; $('rep-date-to').value = ''; }
    renderReports();
  }

  function renderReports() {
    const txs = getFilteredReportTransactions(), valid = txs.filter(t => t.status !== 'VOID');
    $('rep-kpi-sales').textContent = fmtRp(valid.reduce((s, t) => s + (t.total || 0), 0));
    $('rep-kpi-profit').textContent = fmtRp(valid.reduce((s, t) => s + (t.profit || 0), 0));
    $('rep-kpi-count').textContent = `${valid.length} Transaksi`;
    $('rep-kpi-items').textContent = `${valid.reduce((s, t) => s + (t.items || []).reduce((a, b) => a + b.qty, 0), 0)} pcs`;

    const dailyMap = {};
    for (const tx of valid) {
      const k = fmtDateKey(tx.createdAt);
      if (!dailyMap[k]) dailyMap[k] = { date: k, count: 0, items: 0, sales: 0, profit: 0 };
      dailyMap[k].count += 1; dailyMap[k].items += (tx.items || []).reduce((a, b) => a + b.qty, 0);
      dailyMap[k].sales += (tx.total || 0); dailyMap[k].profit += (tx.profit || 0);
    }
    const dailyArr = Object.values(dailyMap).sort((a, b) => b.date.localeCompare(a.date));
    $('rep-tab-daily').innerHTML = dailyArr.length
      ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Tanggal</th><th>Transaksi</th><th>Item Terjual</th><th>Total Omzet</th><th>Estimasi Laba</th></tr></thead><tbody>${dailyArr.map(d => `<tr><td class="fw-bold">${d.date}</td><td class="num">${d.count}</td><td class="num">${d.items} pcs</td><td class="num fw-bold text-primary">${fmtRp(d.sales)}</td><td class="num fw-bold text-success">${fmtRp(d.profit)}</td></tr>`).join('')}</tbody></table></div>`
      : `<div style="padding:24px;text-align:center;color:var(--text-muted);">Belum ada penjualan pada periode ini.</div>`;

    $('rep-tab-history').innerHTML = txs.length
      ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>No Nota</th><th>Waktu</th><th>Pelanggan</th><th>Bayar</th><th>Ringkasan Item</th><th>Total</th><th>Aksi</th></tr></thead><tbody>${txs.map(tx => `<tr style="${tx.status === 'VOID' ? 'opacity:0.55;text-decoration:line-through;' : ''}"><td class="fw-bold">${escapeHtml(tx.invoiceNo)} ${tx.status === 'VOID' ? '<span class="badge badge-danger">BATAL</span>' : ''}</td><td style="white-space:nowrap;">${fmtDateTime(tx.createdAt)}</td><td>${escapeHtml(tx.customerName || 'Umum')}</td><td><span class="badge badge-neutral">${escapeHtml(tx.paymentMethod || 'Tunai')}</span></td><td>${escapeHtml((tx.items || []).map(i => `${i.name} ×${i.qty}`).join(', '))}</td><td class="num fw-bold">${fmtRp(tx.total)}</td><td><button class="btn btn-sm btn-soft" data-open-receipt="${tx.id}">Struk</button></td></tr>`).join('')}</tbody></table></div>`
      : `<div style="padding:24px;text-align:center;color:var(--text-muted);">Belum ada history transaksi pada periode ini.</div>`;

    const logs = (state.stockLogs || []).slice(0, 120);
    $('rep-tab-stocklogs').innerHTML = logs.length
      ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Waktu</th><th>Barang</th><th>Tipe</th><th>Sebelum</th><th>Perubahan</th><th>Sesudah</th><th>Catatan</th></tr></thead><tbody>${logs.map(l => `<tr><td style="white-space:nowrap;">${fmtDateTime(l.createdAt)}</td><td><div class="fw-600">${escapeHtml(l.productName)}</div><div class="text-muted" style="font-size:11.5px;">${escapeHtml(l.barcode || '')}</div></td><td><span class="badge ${l.qtyChange > 0 ? 'badge-success' : (l.qtyChange < 0 ? 'badge-danger' : 'badge-neutral')}">${escapeHtml(l.changeType)}</span></td><td class="num">${l.qtyBefore}</td><td class="num fw-bold">${l.qtyChange > 0 ? '+' : ''}${l.qtyChange}</td><td class="num fw-bold">${l.qtyAfter}</td><td>${escapeHtml(l.reason || '-')}</td></tr>`).join('')}</tbody></table></div>`
      : `<div style="padding:24px;text-align:center;color:var(--text-muted);">Belum ada riwayat pergerakan stok.</div>`;
  }

  function renderSyncSettings() {
    const s = state.settings;
    $('sync-server-url').value = s.syncUrl || ''; $('sync-auto-toggle').checked = !!s.autoSync;
    $('sync-last-info').textContent = s.lastSyncAt ? `Terakhir sinkronisasi: ${fmtDateTime(s.lastSyncAt)}` : 'Belum pernah sinkronisasi ke server laptop.';
    $('sync-status-badge').textContent = s.syncUrl ? 'URL Terisi' : 'Mode Lokal HP';
    $('set-store-name').value = s.storeName || 'PRIMA HOUSEWARE'; $('set-store-phone').value = s.storePhone || '';
    $('set-store-address').value = s.storeAddress || ''; $('set-store-footer').value = s.receiptFooter || '';
    $('set-admin-user').value = s.adminUsername || 'prima'; $('set-admin-pass').value = '';
  }

  function updateMarginPreview() {
    const buy = Number($('prod-buy-price').value || 0), sell = Number($('prod-sell-price').value || 0), profit = sell - buy;
    $('prod-margin-preview').textContent = `${fmtRp(profit)} (${sell > 0 ? Math.round((profit / sell) * 100) : 0}%)`;
  }
  function renderPhotoPreview() {
    $('prod-photo-preview').innerHTML = editingPhotoDataUrl ? `<img src="${editingPhotoDataUrl}" alt="Preview Foto" />` : `Belum ada foto`;
  }
  function openProductModal(product = null, prefillBarcode = '') {
    $('modal-product-title').textContent = product ? 'Edit Data Barang' : 'Tambah Barang Baru';
    $('prod-id').value = product ? product.id : ''; $('prod-barcode').value = product ? product.barcode : prefillBarcode;
    $('prod-name').value = product ? product.name : ''; $('prod-category').value = product ? product.category : 'Peralatan Dapur';
    $('prod-type').value = product ? (product.itemType || '') : ''; $('prod-color').value = product ? (product.color || '') : '';
    $('prod-buy-price').value = product ? (product.buyPrice || 0) : 0; $('prod-sell-price').value = product ? (product.sellPrice || 0) : 0;
    $('prod-stock').value = product ? (product.stock || 0) : 0; $('prod-min-stock').value = product ? (product.minStock ?? 5) : 5;
    $('prod-supplier-name').value = product ? (product.supplierName || '') : ''; $('prod-supplier-phone').value = product ? (product.supplierPhone || '') : '';
    $('prod-supplier-origin').value = product ? (product.supplierOrigin || '') : ''; $('prod-notes').value = product ? (product.notes || '') : '';
    editingPhotoDataUrl = product ? (product.photo || '') : '';
    renderPhotoPreview(); updateMarginPreview(); $('modal-product').classList.remove('hidden');
  }

  async function saveProductForm(e) {
    e.preventDefault();
    const id = $('prod-id').value, barcode = $('prod-barcode').value.trim(), name = $('prod-name').value.trim();
    if (!barcode || !name) { toast('Kode barcode dan nama barang wajib diisi!', 'error'); return; }
    const now = Date.now();
    const payload = {
      barcode, name, category: $('prod-category').value.trim() || 'Umum', itemType: $('prod-type').value.trim(), color: $('prod-color').value.trim(),
      buyPrice: Math.max(0, Number($('prod-buy-price').value || 0)), sellPrice: Math.max(0, Number($('prod-sell-price').value || 0)),
      stock: Math.max(0, Number($('prod-stock').value || 0)), minStock: Math.max(0, Number($('prod-min-stock').value || 5)),
      supplierName: $('prod-supplier-name').value.trim(), supplierPhone: $('prod-supplier-phone').value.trim(),
      supplierOrigin: $('prod-supplier-origin').value.trim(), notes: $('prod-notes').value.trim(), photo: editingPhotoDataUrl, updatedAt: now
    };
    if (id) {
      const idx = state.products.findIndex(p => p.id === id);
      if (idx >= 0) {
        const prev = state.products[idx];
        if (prev.stock !== payload.stock) state.stockLogs.unshift({ id: uid('LOG'), productId: id, productName: payload.name, barcode: payload.barcode, changeType: 'EDIT', qtyBefore: prev.stock, qtyChange: payload.stock - prev.stock, qtyAfter: payload.stock, reason: 'Perubahan stok via Edit Barang', actor: state.settings.adminUsername || 'prima', createdAt: now, updatedAt: now });
        state.products[idx] = { ...prev, ...payload };
      }
      toast(`Barang "${name}" berhasil diperbarui.`, 'success');
    } else {
      const newId = uid('PRD');
      state.products.unshift({ id: newId, createdAt: now, ...payload });
      if (payload.stock > 0) state.stockLogs.unshift({ id: uid('LOG'), productId: newId, productName: payload.name, barcode: payload.barcode, changeType: 'IN', qtyBefore: 0, qtyChange: payload.stock, qtyAfter: payload.stock, reason: `Stok awal (${payload.supplierName || 'Input baru'})`, actor: state.settings.adminUsername || 'prima', createdAt: now, updatedAt: now });
      toast(`Barang "${name}" berhasil ditambahkan!`, 'success');
    }
    $('modal-product').classList.add('hidden'); await persistAndSync(true); renderCurrentView();
  }

  function openAnalyzeModal(product) {
    const a = global.PrimaScanner.computeProductAnalysis(product, state.transactions);
    const imgHtml = product.photo
      ? `<img src="${product.photo}" style="width:92px;height:92px;border-radius:14px;object-fit:cover;border:1px solid var(--border);" />`
      : `<div style="width:92px;height:92px;border-radius:14px;background:var(--surface-2);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;font-weight:800;color:var(--text-muted);font-size:12px;">NO FOTO</div>`;
    $('analyze-body').innerHTML = `
      <div style="display:flex;gap:14px;align-items:flex-start;margin-bottom:16px;">${imgHtml}<div style="flex:1;min-width:0;"><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:4px;"><span class="inv-code">${escapeHtml(product.barcode)}</span><span class="badge ${a.statusClass}">${a.statusLabel}</span></div><h3 style="font-size:18px;font-weight:800;margin-bottom:6px;">${escapeHtml(product.name)}</h3><div class="inv-tags"><span class="badge badge-teal">${escapeHtml(product.category || '-')}</span>${product.itemType ? `<span class="badge badge-neutral">${escapeHtml(product.itemType)}</span>` : ''}${product.color ? `<span class="badge badge-info">${escapeHtml(product.color)}</span>` : ''}</div></div></div>
      <div class="grid-3" style="margin-bottom:14px;">
        <div class="card" style="padding:11px;"><div class="text-muted" style="font-size:12px;">Stok Saat Ini</div><div class="num fw-bold" style="font-size:20px;">${a.stock} pcs</div><div class="text-muted" style="font-size:11.5px;">Min stok: ${a.minStock} pcs</div></div>
        <div class="card" style="padding:11px;"><div class="text-muted" style="font-size:12px;">Harga Jual / Beli</div><div class="num fw-bold text-primary" style="font-size:17px;">${fmtRp(a.sell)}</div><div class="text-muted num" style="font-size:11.5px;">Modal: ${fmtRp(a.buy)}</div></div>
        <div class="card" style="padding:11px;"><div class="text-muted" style="font-size:12px;">Laba / Margin</div><div class="num fw-bold text-success" style="font-size:17px;">${fmtRp(a.unitProfit)}</div><div class="text-muted num" style="font-size:11.5px;">Margin: ${a.marginPct.toFixed(1)}%</div></div>
      </div>
      <div class="grid-2" style="margin-bottom:14px;">
        <div class="card" style="padding:12px;background:var(--surface-2);"><div class="fw-bold" style="margin-bottom:6px;">Performa Penjualan &amp; Nilai Stok</div><div class="summary-line"><span>Total Terjual</span><strong class="num">${a.totalSold} pcs (${a.sold30d} / 30 hari)</strong></div><div class="summary-line"><span>Total Omzet Barang</span><strong class="num">${fmtRp(a.totalRevenue)}</strong></div><div class="summary-line"><span>Nilai Aset Modal Stok</span><strong class="num">${fmtRp(a.assetValue)}</strong></div><div class="summary-line"><span>Terakhir Terjual</span><span>${a.lastSoldAt ? fmtDate(a.lastSoldAt) : 'Belum pernah'}</span></div></div>
        <div class="card" style="padding:12px;background:var(--surface-2);"><div class="fw-bold" style="margin-bottom:6px;">Info Supplier &amp; Asal Barang</div><div class="summary-line"><span>Supplier</span><strong>${escapeHtml(product.supplierName || '-')}</strong></div><div class="summary-line"><span>Kontak/WA</span><span>${escapeHtml(product.supplierPhone || '-')}</span></div><div class="summary-line"><span>Asal Beli</span><span>${escapeHtml(product.supplierOrigin || '-')}</span></div><div class="summary-line"><span>Catatan</span><span>${escapeHtml(product.notes || '-')}</span></div></div>
      </div>
      <div style="padding:12px 14px;border-radius:12px;background:var(--primary-50);border:1px solid var(--primary-light);color:var(--primary-dark);font-size:13.5px;"><strong>Rekomendasi Sistem:</strong> ${escapeHtml(a.recommendation)}</div>`;
    $('analyze-footer').innerHTML = `<button type="button" class="btn btn-outline" id="an-edit-btn">Edit Barang</button><button type="button" class="btn btn-soft" id="an-stock-btn">Atur Stok</button><button type="button" class="btn btn-success" id="an-pos-btn">+ Masuk Kasir</button>`;
    $('an-edit-btn').onclick = () => { $('modal-analyze').classList.add('hidden'); openProductModal(product); };
    $('an-stock-btn').onclick = () => { $('modal-analyze').classList.add('hidden'); openStockModal(product); };
    $('an-pos-btn').onclick = () => { $('modal-analyze').classList.add('hidden'); addToCartByProduct(product); switchView('pos'); };
    $('modal-analyze').classList.remove('hidden');
  }

  function lookupAndAnalyze(query) {
    const q = String(query || '').trim().toLowerCase(); if (!q) return;
    const prods = activeProducts();
    let found = prods.find(p => String(p.barcode || '').toLowerCase() === q) || prods.find(p => String(p.name || '').toLowerCase().includes(q) || String(p.barcode || '').toLowerCase().includes(q));
    if (found) openAnalyzeModal(found);
    else if (confirm(`Barang dengan kode/nama "${query}" belum terdaftar di inventory.\n\nIngin langsung mendaftarkan sebagai barang baru?`)) openProductModal(null, query.trim());
  }

  function openStockModal(product) {
    $('stock-prod-id').value = product.id;
    $('stock-prod-header').innerHTML = `<div class="fw-bold" style="font-size:15px;">${escapeHtml(product.name)}</div><div class="text-muted" style="font-size:12.5px;">Kode: ${escapeHtml(product.barcode)} • Stok saat ini: <strong class="text-primary">${product.stock} pcs</strong> (Min: ${product.minStock})</div>`;
    $('stock-action-type').value = 'IN'; $('stock-qty-input').value = 5; $('stock-reason').value = '';
    updateStockAfterPreview(); $('modal-stock').classList.remove('hidden');
  }
  function updateStockAfterPreview() {
    const prod = state.products.find(p => p.id === $('stock-prod-id').value); if (!prod) return;
    const cur = Number(prod.stock || 0), type = $('stock-action-type').value, qty = Math.max(0, Number($('stock-qty-input').value || 0));
    $('stock-after-preview').textContent = `${type === 'IN' ? cur + qty : (type === 'OUT' ? Math.max(0, cur - qty) : qty)} pcs`;
  }
  async function saveStockAdjustment(e) {
    e.preventDefault();
    const prod = state.products.find(p => p.id === $('stock-prod-id').value); if (!prod) return;
    const cur = Number(prod.stock || 0), type = $('stock-action-type').value, qty = Math.max(0, Number($('stock-qty-input').value || 0));
    const after = type === 'IN' ? cur + qty : (type === 'OUT' ? Math.max(0, cur - qty) : qty);
    const now = Date.now(); prod.stock = after; prod.updatedAt = now;
    state.stockLogs.unshift({ id: uid('LOG'), productId: prod.id, productName: prod.name, barcode: prod.barcode, changeType: type, qtyBefore: cur, qtyChange: after - cur, qtyAfter: after, reason: $('stock-reason').value.trim() || (type === 'IN' ? 'Restock Masuk' : (type === 'OUT' ? 'Stok Keluar' : 'Stock Opname Admin')), actor: state.settings.adminUsername || 'prima', createdAt: now, updatedAt: now });
    $('modal-stock').classList.add('hidden'); await persistAndSync(true); renderCurrentView();
    toast(`Stok "${prod.name}" diperbarui: ${cur} → ${after} pcs.`, 'success');
  }

  function openReceiptModal(tx) {
    activeReceiptTx = tx;
    const s = state.settings;
    const html = `<div class="receipt-paper"><div class="receipt-center"><div class="receipt-store">${escapeHtml((s.storeName || 'PRIMA HOUSEWARE').toUpperCase())}</div>${s.storeAddress ? `<div style="font-size:11.5px;">${escapeHtml(s.storeAddress)}</div>` : ''}${s.storePhone ? `<div style="font-size:11.5px;">Telp/WA: ${escapeHtml(s.storePhone)}</div>` : ''}</div><hr class="receipt-hr" /><div class="receipt-row"><span>Nota</span><span>${escapeHtml(tx.invoiceNo)}</span></div><div class="receipt-row"><span>Tgl</span><span>${fmtDateTime(tx.createdAt)}</span></div><div class="receipt-row"><span>Kasir</span><span>${escapeHtml(tx.cashier || 'prima')}</span></div><div class="receipt-row"><span>Pelanggan</span><span>${escapeHtml(tx.customerName || 'Umum')}</span></div><div class="receipt-row"><span>Bayar</span><span>${escapeHtml(tx.paymentMethod || 'Tunai')}</span></div><hr class="receipt-hr" />${(tx.items || []).map(it => `<div class="receipt-item-name">${escapeHtml(it.name)}</div><div class="receipt-row"><span>${it.qty} × ${fmtRp(it.sellPrice)}</span><span>${fmtRp(it.lineTotal)}</span></div>`).join('')}<hr class="receipt-hr" /><div class="receipt-row"><span>Subtotal</span><span>${fmtRp(tx.subtotal)}</span></div>${tx.discount > 0 ? `<div class="receipt-row"><span>Diskon</span><span>-${fmtRp(tx.discount)}</span></div>` : ''}<div class="receipt-row" style="font-size:15px;font-weight:900;margin-top:4px;"><span>TOTAL</span><span>${fmtRp(tx.total)}</span></div><div class="receipt-row"><span>Dibayar</span><span>${fmtRp(tx.paid)}</span></div><div class="receipt-row"><span>Kembalian</span><span>${fmtRp(tx.change)}</span></div><hr class="receipt-hr" /><div class="receipt-center" style="font-size:11.5px;margin-top:6px;">${escapeHtml(s.receiptFooter || 'Terima kasih telah berbelanja!')}</div></div>`;
    $('receipt-preview-wrap').innerHTML = html; $('print-area').innerHTML = html;
    $('receipt-void-btn').classList.toggle('hidden', tx.status === 'VOID');
    $('modal-receipt').classList.remove('hidden');
  }

  function openScanner(mode, onFillCallback = null) {
    global.PrimaScanner.open(mode, (code, activeMode) => {
      if (mode === 'fill' && typeof onFillCallback === 'function') { global.PrimaScanner.close(); onFillCallback(code); return; }
      if (activeMode === 'pos') {
        const prod = activeProducts().find(p => String(p.barcode || '').toLowerCase() === code.toLowerCase());
        if (prod) { addToCartByProduct(prod); toast(`+1 ${prod.name} masuk keranjang!`, 'success'); }
        else toast(`Barcode "${code}" tidak ditemukan di inventory.`, 'warn');
      } else { global.PrimaScanner.close(); lookupAndAnalyze(code); }
    });
  }

  async function runExport(fn, successMsg) {
    try { await fn(); toast(successMsg, 'success'); }
    catch (err) { toast(err.message || 'Gagal mengekspor file.', 'error'); }
  }
  async function exportRestockNow() {
    const lows = lowStockProducts();
    if (!lows.length) { toast('Tidak ada barang stok menipis untuk diekspor.', 'info'); return; }
    await runExport(() => global.PrimaExports.exportRestockPDF(lows, state.restockPlans || {}, state.settings), 'List Belanjaan PDF siap!');
  }

  function bindEvents() {
    $('toggle-pw-btn').addEventListener('click', () => { const i = $('login-password'); i.type = i.type === 'password' ? 'text' : 'password'; });
    $('login-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const u = $('login-username').value.trim(), p = $('login-password').value, errEl = $('login-error');
      if (u.toLowerCase() === (state.settings.adminUsername || 'prima').toLowerCase() && p === (state.settings.adminPassword || 'houseware')) {
        errEl.classList.add('hidden'); sessionStorage.setItem('prima_auth', '1');
        if ($('login-remember').checked) localStorage.setItem('prima_auth_remember', '1');
        showApp(); toast(`Selamat datang di ${state.settings.storeName || 'PRIMA HOUSEWARE'}!`, 'success');
      } else { errEl.textContent = 'Username atau password salah! Default: prima / houseware'; errEl.classList.remove('hidden'); }
    });
    $('sidebar-logout').addEventListener('click', logout); $('topbar-logout-btn').addEventListener('click', logout);
    document.querySelectorAll('[data-view]').forEach(btn => btn.addEventListener('click', () => switchView(btn.dataset.view)));
    $('topbar-scan-btn').addEventListener('click', () => openScanner(currentView === 'pos' ? 'pos' : 'analyze'));
    $('topbar-sync-pill').addEventListener('click', () => switchView('sync'));

    $('qa-scan-analyze').addEventListener('click', () => openScanner('analyze'));
    $('qa-open-pos').addEventListener('click', () => switchView('pos'));
    $('qa-add-product').addEventListener('click', () => openProductModal(null));
    $('qa-export-excel').addEventListener('click', () => runExport(() => global.PrimaExports.exportExcelWorkbook(state), 'Excel berhasil diekspor!'));
    $('dash-go-restock').addEventListener('click', () => switchView('restock'));
    $('dash-view-all-low').addEventListener('click', () => switchView('restock'));
    $('dash-export-restock-pdf').addEventListener('click', exportRestockNow);
    $('dash-quick-analyze-btn').addEventListener('click', () => lookupAndAnalyze($('dash-quick-search').value));
    $('dash-quick-scan-btn').addEventListener('click', () => openScanner('analyze'));
    $('dash-quick-search').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); lookupAndAnalyze(e.target.value); } });
    $('dash-quick-search').addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase(), box = $('dash-quick-suggestions');
      if (!q) { box.innerHTML = ''; return; }
      box.innerHTML = activeProducts().filter(p => p.name.toLowerCase().includes(q) || String(p.barcode || '').toLowerCase().includes(q)).slice(0, 5).map(p => `<button type="button" class="chip" data-quick-analyze-id="${p.id}">${escapeHtml(p.name)} (${p.stock})</button>`).join('');
    });

    document.addEventListener('click', (e) => {
      const anBtn = e.target.closest('[data-quick-analyze-id]');
      if (anBtn) { const p = activeProducts().find(x => x.id === anBtn.dataset.quickAnalyzeId); if (p) openAnalyzeModal(p); }
      const closeBtn = e.target.closest('[data-close-modal]');
      if (closeBtn) $(closeBtn.dataset.closeModal).classList.add('hidden');
    });

    $('pos-scan-btn').addEventListener('click', () => openScanner('pos'));
    $('pos-search').addEventListener('input', renderPOS);
    $('pos-search').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault(); const q = e.target.value.trim().toLowerCase(); if (!q) return;
        const exact = activeProducts().find(p => String(p.barcode || '').toLowerCase() === q) || activeProducts().find(p => p.name.toLowerCase().includes(q));
        if (exact) { addToCartByProduct(exact); e.target.value = ''; renderPOS(); } else toast('Barang tidak ditemukan.', 'warn');
      }
    });
    $('pos-category-filter').addEventListener('change', renderPOS);
    $('pos-catalog').addEventListener('click', (e) => { const c = e.target.closest('[data-pos-add]'); if (c) addToCartByProduct(activeProducts().find(x => x.id === c.dataset.posAdd)); });
    $('pos-cart-list').addEventListener('click', (e) => {
      const inc = e.target.closest('[data-cart-inc]'), dec = e.target.closest('[data-cart-dec]'), del = e.target.closest('[data-cart-del]');
      if (inc) { const it = cart[Number(inc.dataset.cartInc)]; if (it && it.qty < it.maxStock) { it.qty += 1; renderCart(); } else toast(`Stok maksimal ${it.maxStock} pcs.`, 'warn'); }
      else if (dec) { const i = Number(dec.dataset.cartDec); if (cart[i].qty > 1) cart[i].qty -= 1; else cart.splice(i, 1); renderCart(); }
      else if (del) { cart.splice(Number(del.dataset.cartDel), 1); renderCart(); }
    });
    $('pos-clear-cart').addEventListener('click', () => { cart = []; renderCart(); });
    $('pos-discount').addEventListener('input', updateCartTotals); $('pos-paid').addEventListener('input', updateCartTotals);
    $('cash-exact').addEventListener('click', () => { $('pos-paid').value = updateCartTotals().total; updateCartTotals(); });
    document.querySelectorAll('[data-cash]').forEach(btn => btn.addEventListener('click', () => { $('pos-paid').value = Number(btn.dataset.cash); updateCartTotals(); }));
    $('pos-checkout-btn').addEventListener('click', checkoutPOS);

    $('inv-add-btn').addEventListener('click', () => openProductModal(null));
    $('inv-scan-btn').addEventListener('click', () => openScanner('analyze'));
    $('inv-export-pdf-btn').addEventListener('click', () => runExport(() => global.PrimaExports.exportInventoryPDF(activeProducts(), state.settings), 'PDF Inventory siap!'));
    $('inv-export-xlsx-btn').addEventListener('click', () => runExport(() => global.PrimaExports.exportExcelWorkbook(state), 'Excel berhasil diekspor!'));
    ['inv-search', 'inv-cat-filter', 'inv-supplier-filter', 'inv-sort'].forEach(id => $(id).addEventListener(id === 'inv-search' ? 'input' : 'change', renderInventory));
    document.querySelectorAll('[data-stock-filter]').forEach(ch => ch.addEventListener('click', () => { invStockFilter = ch.dataset.stockFilter; document.querySelectorAll('[data-stock-filter]').forEach(c => c.classList.toggle('active', c === ch)); renderInventory(); }));
    $('inv-list').addEventListener('click', async (e) => {
      const an = e.target.closest('[data-inv-analyze]'), st = e.target.closest('[data-inv-stock]'), ed = e.target.closest('[data-inv-edit]'), dl = e.target.closest('[data-inv-del]');
      if (an) { const p = activeProducts().find(x => x.id === an.dataset.invAnalyze); if (p) openAnalyzeModal(p); }
      else if (st) { const p = activeProducts().find(x => x.id === st.dataset.invStock); if (p) openStockModal(p); }
      else if (ed) { const p = activeProducts().find(x => x.id === ed.dataset.invEdit); if (p) openProductModal(p); }
      else if (dl) { const p = activeProducts().find(x => x.id === dl.dataset.invDel); if (p && confirm(`Hapus barang "${p.name}"?`)) { p.deleted = true; p.updatedAt = Date.now(); await persistAndSync(true); renderInventory(); toast(`Barang "${p.name}" dihapus.`, 'info'); } }
    });

    $('product-form').addEventListener('submit', saveProductForm);
    $('prod-buy-price').addEventListener('input', updateMarginPreview); $('prod-sell-price').addEventListener('input', updateMarginPreview);
    $('prod-gen-code-btn').addEventListener('click', () => { $('prod-barcode').value = '899' + String(Date.now()).slice(-10); });
    $('prod-scan-code-btn').addEventListener('click', () => openScanner('fill', (code) => { $('prod-barcode').value = code; toast(`Kode barcode terisi: ${code}`, 'success'); }));
    $('prod-photo-input').addEventListener('change', async (e) => { const f = e.target.files?.[0]; if (!f) return; try { editingPhotoDataUrl = await compressImageFile(f); renderPhotoPreview(); toast('Foto dimuat & dikompresi.', 'success'); } catch (_) { toast('Gagal memproses foto.', 'error'); } e.target.value = ''; });
    $('prod-photo-clear').addEventListener('click', () => { editingPhotoDataUrl = ''; renderPhotoPreview(); });

    $('stock-action-type').addEventListener('change', updateStockAfterPreview); $('stock-qty-input').addEventListener('input', updateStockAfterPreview);
    $('stock-form').addEventListener('submit', saveStockAdjustment);

    $('scanner-close-btn').addEventListener('click', () => global.PrimaScanner.close());
    document.querySelectorAll('[data-scan-mode]').forEach(c => c.addEventListener('click', () => global.PrimaScanner.setMode(c.dataset.scanMode)));
    $('scanner-manual-go').addEventListener('click', () => {
      const val = $('scanner-manual-input').value.trim(); if (!val) return;
      const activeMode = document.querySelector('[data-scan-mode].active')?.dataset.scanMode || 'analyze';
      if (activeMode === 'pos') {
        const prod = activeProducts().find(p => String(p.barcode || '').toLowerCase() === val.toLowerCase()) || activeProducts().find(p => p.name.toLowerCase().includes(val.toLowerCase()));
        if (prod) { addToCartByProduct(prod); toast(`+1 ${prod.name} masuk keranjang!`, 'success'); $('scanner-manual-input').value = ''; } else toast('Barang tidak ditemukan.', 'warn');
      } else { global.PrimaScanner.close(); lookupAndAnalyze(val); }
    });

    $('notif-enabled-toggle').addEventListener('change', async (e) => { state.settings.notifEnabled = e.target.checked; state.settings.updatedAt = Date.now(); await persistAndSync(false); const res = await global.PrimaSync.scheduleDaily8AM(state); $('notif-status-text').textContent = res.message; toast(res.message, 'success'); });
    $('notif-test-btn').addEventListener('click', async () => { try { const msg = await global.PrimaSync.sendTestNotification(state); toast(`Notifikasi dikirim: ${msg.title}`, 'success'); } catch (err) { toast(err.message || 'Gagal mengirim notifikasi tes.', 'error'); } });
    $('restock-export-pdf-btn').addEventListener('click', exportRestockNow);
    $('restock-table-wrap').addEventListener('input', (e) => {
      const inp = e.target.closest('[data-restock-qty]'); if (!inp) return;
      state.restockPlans[inp.dataset.restockQty] = Math.max(1, Number(inp.value || 1)); global.PrimaDB.save(state);
      let tq = 0, tc = 0;
      for (const p of lowStockProducts()) { const q = Number(state.restockPlans[p.id] ?? Math.max((p.minStock || 5) * 2 - (p.stock || 0), p.minStock || 5)); tq += q; tc += q * Number(p.buyPrice || 0); }
      $('restock-qty-total').textContent = `${tq} Pcs`; $('restock-est-cost').textContent = fmtRp(tc);
    });
    $('restock-table-wrap').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-restock-receive]'); if (!btn) return;
      const p = activeProducts().find(x => x.id === btn.dataset.restockReceive); if (!p) return;
      const qtyAdd = Number(state.restockPlans[p.id] ?? Math.max((p.minStock || 5) * 2 - (p.stock || 0), p.minStock || 5));
      if (!confirm(`Terima restock +${qtyAdd} pcs untuk "${p.name}"?`)) return;
      const before = Number(p.stock || 0), now = Date.now(); p.stock = before + qtyAdd; p.updatedAt = now; delete state.restockPlans[p.id];
      state.stockLogs.unshift({ id: uid('LOG'), productId: p.id, productName: p.name, barcode: p.barcode, changeType: 'IN', qtyBefore: before, qtyChange: qtyAdd, qtyAfter: p.stock, reason: `Restock Belanjaan (${p.supplierName || 'Supplier'})`, actor: state.settings.adminUsername || 'prima', createdAt: now, updatedAt: now });
      await persistAndSync(true); renderRestock(); toast(`Restock +${qtyAdd} pcs "${p.name}" dicatat!`, 'success');
    });

    document.querySelectorAll('[data-period]').forEach(btn => btn.addEventListener('click', () => applyReportPeriod(btn.dataset.period)));
    ['rep-date-from', 'rep-date-to', 'rep-search'].forEach(id => $(id).addEventListener(id === 'rep-search' ? 'input' : 'change', renderReports));
    document.querySelectorAll('[data-rep-tab]').forEach(tab => tab.addEventListener('click', () => { repSubTab = tab.dataset.repTab; document.querySelectorAll('[data-rep-tab]').forEach(t => t.classList.toggle('active', t === tab)); $('rep-tab-daily').classList.toggle('hidden', repSubTab !== 'daily'); $('rep-tab-history').classList.toggle('hidden', repSubTab !== 'history'); $('rep-tab-stocklogs').classList.toggle('hidden', repSubTab !== 'stocklogs'); }));
    $('rep-tab-history').addEventListener('click', (e) => { const btn = e.target.closest('[data-open-receipt]'); if (btn) { const tx = state.transactions.find(t => t.id === btn.dataset.openReceipt); if (tx) openReceiptModal(tx); } });
    $('rep-export-pdf-btn').addEventListener('click', () => runExport(() => global.PrimaExports.exportSalesReportPDF(getFilteredReportTransactions(), `${$('rep-date-from').value || 'Awal'} s/d ${$('rep-date-to').value || 'Sekarang'}`, state.settings), 'PDF Rekap Penjualan siap!'));
    $('rep-export-xlsx-btn').addEventListener('click', () => runExport(() => global.PrimaExports.exportExcelWorkbook(state), 'Excel berhasil diekspor!'));

    $('receipt-print-btn').addEventListener('click', () => window.print());
    $('receipt-pdf-btn').addEventListener('click', () => { if (activeReceiptTx) runExport(() => global.PrimaExports.exportReceiptPDF(activeReceiptTx, state.settings), 'Struk PDF siap!'); });
    $('receipt-void-btn').addEventListener('click', async () => {
      if (!activeReceiptTx || activeReceiptTx.status === 'VOID' || !confirm(`Batalkan transaksi ${activeReceiptTx.invoiceNo} & kembalikan stok?`)) return;
      const now = Date.now(); activeReceiptTx.status = 'VOID'; activeReceiptTx.updatedAt = now;
      for (const it of (activeReceiptTx.items || [])) {
        const prod = state.products.find(p => p.id === it.productId);
        if (prod) { const before = Number(prod.stock || 0); prod.stock = before + Number(it.qty || 0); prod.updatedAt = now; state.stockLogs.unshift({ id: uid('LOG'), productId: prod.id, productName: prod.name, barcode: prod.barcode, changeType: 'VOID_RETURN', qtyBefore: before, qtyChange: Number(it.qty || 0), qtyAfter: prod.stock, reason: `Pembatalan ${activeReceiptTx.invoiceNo}`, actor: state.settings.adminUsername || 'prima', createdAt: now, updatedAt: now }); }
      }
      $('modal-receipt').classList.add('hidden'); await persistAndSync(true); renderCurrentView(); toast(`Transaksi ${activeReceiptTx.invoiceNo} dibatalkan.`, 'warn');
    });

    $('sync-test-btn').addEventListener('click', async () => {
      const url = $('sync-server-url').value.trim(); state.settings.syncUrl = url; await global.PrimaDB.save(state);
      try { const info = await global.PrimaSync.testConnection(url); setSyncPill('online', 'WiFi Terhubung'); $('sync-status-badge').textContent = 'Terhubung'; $('sync-status-badge').className = 'badge badge-success'; toast(`Terhubung ke ${info.app}! (${info.counts?.products || 0} produk di server)`, 'success'); }
      catch (err) { setSyncPill('offline', 'Gagal Konek'); $('sync-status-badge').textContent = 'Offline'; $('sync-status-badge').className = 'badge badge-danger'; toast(err.message, 'error'); }
    });
    $('sync-now-btn').addEventListener('click', async () => {
      state.settings.syncUrl = $('sync-server-url').value.trim(); state.settings.autoSync = $('sync-auto-toggle').checked; await global.PrimaDB.save(state);
      setSyncPill('syncing', 'Syncing...');
      try { state = await global.PrimaSync.syncNow(state); setSyncPill('online', 'WiFi Tersinkron'); $('sync-status-badge').textContent = 'Tersinkron'; $('sync-status-badge').className = 'badge badge-success'; renderSyncSettings(); updateLowBadges(); toast('Sinkronisasi 2-arah HP ↔ Laptop berhasil!', 'success'); }
      catch (err) { setSyncPill('offline', 'Lokal HP'); toast(err.message || 'Gagal sinkronisasi.', 'error'); }
    });
    $('sync-auto-toggle').addEventListener('change', async (e) => { state.settings.syncUrl = $('sync-server-url').value.trim(); state.settings.autoSync = e.target.checked; await global.PrimaDB.save(state); toast(e.target.checked ? 'Auto-Sync WiFi aktif.' : 'Auto-Sync WiFi dimatikan.', 'info'); });

    $('exp-sql-seed-btn').addEventListener('click', () => runExport(() => global.PrimaExports.exportSqlSeed(state), 'SQL Seed (.sql) siap!'));
    $('exp-excel-all-btn').addEventListener('click', () => runExport(() => global.PrimaExports.exportExcelWorkbook(state), 'Excel (.xlsx) berhasil dibuat!'));
    $('exp-pdf-inv-btn').addEventListener('click', () => runExport(() => global.PrimaExports.exportInventoryPDF(activeProducts(), state.settings), 'PDF Inventory siap!'));
    $('exp-pdf-restock-btn').addEventListener('click', exportRestockNow);
    $('exp-json-backup-btn').addEventListener('click', () => runExport(() => global.PrimaExports.exportJsonBackup(state), 'Backup JSON tersimpan!'));
    $('imp-json-file').addEventListener('change', async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      try {
        const imported = JSON.parse(await f.text()); const data = imported.data || imported;
        if (!Array.isArray(data.products)) throw new Error('Format file backup tidak valid.');
        if (!confirm('Restore data backup ini?')) return;
        state = { products: data.products || [], transactions: data.transactions || [], stockLogs: data.stockLogs || [], settings: { ...global.PrimaDB.DEFAULT_SETTINGS, ...(data.settings || {}) }, restockPlans: data.restockPlans || {} };
        await persistAndSync(false); updateStoreBranding(); renderCurrentView(); toast('Backup JSON berhasil di-restore!', 'success');
      } catch (err) { toast(err.message || 'Gagal membaca file JSON.', 'error'); }
      e.target.value = '';
    });

    $('settings-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      state.settings.storeName = $('set-store-name').value.trim() || 'PRIMA HOUSEWARE';
      state.settings.storePhone = $('set-store-phone').value.trim();
      state.settings.storeAddress = $('set-store-address').value.trim();
      state.settings.receiptFooter = $('set-store-footer').value.trim();
      state.settings.adminUsername = $('set-admin-user').value.trim() || 'prima';
      const newPw = $('set-admin-pass').value; if (newPw) state.settings.adminPassword = newPw;
      state.settings.updatedAt = Date.now();
      await persistAndSync(true); updateStoreBranding(); $('set-admin-pass').value = '';
      toast('Pengaturan toko & admin berhasil disimpan!', 'success');
    });
    $('reset-sample-btn').addEventListener('click', async () => {
      if (!confirm('Muat ulang 10 data barang contoh & transaksi contoh PRIMA HOUSEWARE?')) return;
      const keep = { syncUrl: state.settings.syncUrl, autoSync: state.settings.autoSync };
      state = global.PrimaDB.createSampleData(); state.settings = { ...state.settings, ...keep };
      await persistAndSync(false); renderCurrentView(); toast('Data contoh dimuat ulang.', 'success');
    });
    $('wipe-all-btn').addEventListener('click', async () => {
      if (!confirm('PERINGATAN: Hapus seluruh barang, transaksi, dan log stok untuk mulai toko dari kosong?')) return;
      state.products = []; state.transactions = []; state.stockLogs = []; state.restockPlans = {}; cart = [];
      await persistAndSync(false); renderCurrentView(); toast('Seluruh data toko dikosongkan.', 'warn');
    });

    global.PrimaSync.bindNotificationTap(() => { if (isLoggedIn()) switchView('restock'); });
  }

  async function init() {
    state = await global.PrimaDB.load();
    bindEvents();
    applyReportPeriod('today');
    if (isLoggedIn()) showApp();
    else { $('login-screen').classList.remove('hidden'); $('app-shell').classList.add('hidden'); }
  }
  document.addEventListener('DOMContentLoaded', init);
})(window);
