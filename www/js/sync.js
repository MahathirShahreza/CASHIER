/**
 * PRIMA HOUSEWARE — WiFi LAN Express.js Sync + Daily 08:00 AM Low-Stock Notification Scheduler
 */
(function (global) {
  'use strict';

  const DAILY_NOTIF_ID = 80800;
  const TEST_NOTIF_ID = 80801;

  function isNativeAndroid() {
    return !!(global.Capacitor && typeof global.Capacitor.isNativePlatform === 'function' && global.Capacitor.isNativePlatform());
  }
  function cleanUrl(url) { return String(url || '').trim().replace(/\/+$/, ''); }
  function getLowStockProducts(state) {
    return (state.products || []).filter(p => !p.deleted && Number(p.stock || 0) <= Number(p.minStock || 5)).sort((a, b) => (a.stock || 0) - (b.stock || 0));
  }
  function buildNotificationMessage(lowItems) {
    if (!lowItems.length) {
      return { title: 'PRIMA HOUSEWARE • Cek Stok 08:00', body: 'Semua stok barang aman! Tidak ada barang di bawah batas minimum hari ini.' };
    }
    const preview = lowItems.slice(0, 3).map(p => `${p.name} (sisa ${p.stock})`).join(', ');
    const extra = lowItems.length > 3 ? ` +${lowItems.length - 3} barang lainnya` : '';
    return {
      title: `PRIMA HOUSEWARE: ${lowItems.length} Barang Stok Menipis!`,
      body: `Segera restock: ${preview}${extra}. Ketuk untuk buka & export daftar belanjaan PDF.`
    };
  }

  global.PrimaSync = {
    isNativeAndroid,
    async testConnection(url) {
      const base = cleanUrl(url);
      if (!base) throw new Error('Masukkan URL server laptop terlebih dahulu (contoh: http://192.168.1.10:3000)');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(`${base}/api/health`, { signal: controller.signal });
        clearTimeout(timer);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
      } catch (_) {
        clearTimeout(timer);
        throw new Error(`Tidak bisa terhubung ke ${base}. Pastikan HP & Laptop di WiFi yang sama dan server Express.js sudah berjalan.`);
      }
    },
    async syncNow(state) {
      const base = cleanUrl(state.settings?.syncUrl);
      if (!base) throw new Error('URL Server Laptop belum diatur.');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      try {
        const res = await fetch(`${base}/api/sync`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ products: state.products || [], transactions: state.transactions || [], stockLogs: state.stockLogs || [], settings: state.settings }),
          signal: controller.signal
        });
        clearTimeout(timer);
        if (!res.ok) throw new Error(`Server membalas HTTP ${res.status}`);
        const json = await res.json();
        if (!json.ok || !json.data) throw new Error(json.error || 'Respon sync tidak valid');
        const merged = global.PrimaDB.mergeState(state, json.data);
        merged.settings.lastSyncAt = Date.now();
        await global.PrimaDB.save(merged);
        return merged;
      } catch (err) {
        clearTimeout(timer);
        throw err;
      }
    },
    async scheduleDaily8AM(state) {
      const enabled = state.settings?.notifEnabled !== false;
      const lowItems = getLowStockProducts(state);
      const msg = buildNotificationMessage(lowItems);
      const LN = global.Capacitor?.Plugins?.LocalNotifications;
      if (isNativeAndroid() && LN) {
        try {
          const perm = await LN.requestPermissions();
          if (perm?.display !== 'granted') return { ok: false, platform: 'android', message: 'Izin notifikasi Android belum diaktifkan.' };
          try { await LN.cancel({ notifications: [{ id: DAILY_NOTIF_ID }] }); } catch (_) {}
          if (!enabled) return { ok: true, platform: 'android', message: 'Pengingat harian jam 08:00 dimatikan.' };
          await LN.schedule({
            notifications: [{
              id: DAILY_NOTIF_ID, title: msg.title, body: msg.body,
              schedule: { on: { hour: 8, minute: 0 }, repeats: true, allowWhileIdle: true },
              smallIcon: 'ic_launcher', extra: { action: 'open_restock' }
            }]
          });
          return { ok: true, platform: 'android', message: `Notifikasi Android terjadwal otomatis setiap hari jam 08:00 (${lowItems.length} barang menipis).` };
        } catch (_) {
          return { ok: false, platform: 'android', message: 'Gagal menjadwalkan notifikasi Android.' };
        }
      }
      if (enabled && 'Notification' in global) {
        const todayKey = global.PrimaDB.fmtDateKey(Date.now());
        if (new Date().getHours() >= 8 && localStorage.getItem('prima_web_notif_8am_date') !== todayKey && lowItems.length > 0 && Notification.permission === 'granted') {
          new Notification(msg.title, { body: msg.body, icon: 'icon-192.png' });
          localStorage.setItem('prima_web_notif_8am_date', todayKey);
        }
      }
      return { ok: true, platform: 'web', message: enabled ? `Mode Web: Pengingat jam 08:00 aktif (${lowItems.length} barang menipis).` : 'Pengingat jam 08:00 dimatikan.' };
    },
    async sendTestNotification(state) {
      const msg = buildNotificationMessage(getLowStockProducts(state));
      const LN = global.Capacitor?.Plugins?.LocalNotifications;
      if (isNativeAndroid() && LN) {
        const perm = await LN.requestPermissions();
        if (perm?.display !== 'granted') throw new Error('Mohon izinkan Notifikasi di pengaturan HP Android untuk PRIMA HOUSEWARE.');
        await LN.schedule({ notifications: [{ id: TEST_NOTIF_ID, title: msg.title, body: msg.body, schedule: { at: new Date(Date.now() + 1200) }, smallIcon: 'ic_launcher', extra: { action: 'open_restock' } }] });
        return msg;
      }
      if ('Notification' in global) {
        let perm = Notification.permission;
        if (perm === 'default') perm = await Notification.requestPermission();
        if (perm === 'granted') new Notification(msg.title, { body: msg.body, icon: 'icon-192.png' });
      }
      return msg;
    },
    bindNotificationTap(onTapRestock) {
      const LN = global.Capacitor?.Plugins?.LocalNotifications;
      if (isNativeAndroid() && LN && typeof LN.addListener === 'function') {
        try { LN.addListener('localNotificationActionPerformed', () => { if (typeof onTapRestock === 'function') onTapRestock(); }); } catch (_) {}
      }
    }
  };
})(window);
