/**
 * SJnet Hub — Backend Controller (Google Apps Script)
 * Menangani routing Web App, autentikasi Admin, CRUD Google Sheets,
 * pencarian/filter/pagination backend, dan sinkronisasi instan.
 */

var SHEET_NAMES = {
  PAKET: 'PaketInternet',
  VIDEO: 'VideoEdukasi',
  SETTING: 'PengaturanHub'
};

var COL_PAKET = {
  ID: 0,
  NAMA: 1,
  KECEPATAN: 2,
  HARGA: 3,
  BADGE: 4,
  FITUR: 5,
  URUTAN: 6,
  STATUS: 7,
  UPDATED_AT: 8
};

var COL_VIDEO = {
  ID: 0,
  JUDUL: 1,
  KATEGORI: 2,
  URL_YOUTUBE: 3,
  YOUTUBE_ID: 4,
  DESKRIPSI: 5,
  URUTAN: 6,
  STATUS: 7,
  UPDATED_AT: 8
};

var COL_SETTING = {
  KUNCI: 0,
  NILAI: 1,
  UPDATED_AT: 2
};

var SESSION_TTL_SECONDS = 7200; // 2 jam

/**
 * Entry point Web App Google Apps Script.
 */
function doGet(e) {
  return HtmlService.createTemplateFromFile('index')
    .evaluate()
    .setTitle('SJnet Hub — Paket Internet & Edukasi Klien')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0');
}

// ============================================================================
// BOOTSTRAP & API PUBLIK (KLIEN)
// ============================================================================

/**
 * Mengambil data awal saat aplikasi pertama kali dibuka:
 * pengaturan hub dan halaman pertama paket internet aktif.
 */
function getInitialAppBootstrap() {
  var ss = getReadySpreadsheet_();
  var settings = readSettingsMap_(ss);
  var paketRes = queryPaket_(ss, {
    search: '',
    statusFilter: 'Aktif',
    page: 1,
    limit: 12
  });

  return {
    ok: true,
    settings: settings,
    paket: paketRes
  };
}

/**
 * Mengambil pengaturan tampilan Hub & WhatsApp.
 */
function getHubSettings() {
  var ss = getReadySpreadsheet_();
  return {
    ok: true,
    settings: readSettingsMap_(ss)
  };
}

/**
 * Mengambil daftar Paket Internet dengan pencarian, filter status, dan pagination di backend.
 */
function getPaketList(params) {
  var opts = params || {};
  var requestedStatus = String(opts.statusFilter || 'Aktif');
  if (requestedStatus !== 'Aktif') {
    requireAdmin_(opts.token);
  }

  var ss = getReadySpreadsheet_();
  var result = queryPaket_(ss, {
    search: String(opts.search || ''),
    statusFilter: requestedStatus,
    page: parseInt(opts.page, 10) || 1,
    limit: parseInt(opts.limit, 10) || 12
  });

  return {
    ok: true,
    items: result.items,
    total: result.total,
    page: result.page,
    limit: result.limit,
    hasMore: result.hasMore
  };
}

/**
 * Mengambil daftar Video Edukasi dengan pencarian, filter kategori, filter status, dan pagination di backend.
 */
function getVideoList(params) {
  var opts = params || {};
  var requestedStatus = String(opts.statusFilter || 'Aktif');
  if (requestedStatus !== 'Aktif') {
    requireAdmin_(opts.token);
  }

  var ss = getReadySpreadsheet_();
  var result = queryVideo_(ss, {
    search: String(opts.search || ''),
    category: String(opts.category || 'Semua'),
    statusFilter: requestedStatus,
    page: parseInt(opts.page, 10) || 1,
    limit: parseInt(opts.limit, 10) || 12
  });

  return {
    ok: true,
    items: result.items,
    categories: result.categories,
    total: result.total,
    page: result.page,
    limit: result.limit,
    hasMore: result.hasMore
  };
}

// ============================================================================
// AUTENTIKASI ADMIN (PropertiesService + CacheService)
// ============================================================================

/**
 * Memverifikasi login Admin menggunakan Username & Password (SHA-256 salted).
 */
function loginAdmin(credentials) {
  var creds = credentials || {};
  var usernameInput = String(creds.username || '').trim();
  var passwordInput = String(creds.password || '');

  if (!usernameInput || !passwordInput) {
    throw new Error('Username dan Password wajib diisi.');
  }

  initAdminCredentialsIfMissing_();
  var props = PropertiesService.getScriptProperties();
  var storedUser = String(props.getProperty('ADMIN_USERNAME') || 'admin');
  var storedSalt = String(props.getProperty('ADMIN_PASSWORD_SALT') || '');
  var storedHash = String(props.getProperty('ADMIN_PASSWORD_HASH') || '');

  var attemptHash = computeSha256Hex_(storedSalt + ':' + passwordInput);
  if (usernameInput !== storedUser || attemptHash !== storedHash) {
    throw new Error('Username atau Password Admin salah.');
  }

  var token = Utilities.getUuid();
  var sessionObj = {
    username: storedUser,
    loginAt: getNowStr_()
  };
  CacheService.getScriptCache().put(
    'admin_session_' + token,
    JSON.stringify(sessionObj),
    SESSION_TTL_SECONDS
  );

  return {
    ok: true,
    token: token,
    username: storedUser
  };
}

/**
 * Mengecek apakah session token Admin masih berlaku.
 */
function verifyAdminSession(token) {
  var cleanToken = String(token || '').trim();
  if (!cleanToken) {
    return { ok: true, valid: false };
  }
  var cache = CacheService.getScriptCache();
  var raw = cache.get('admin_session_' + cleanToken);
  if (!raw) {
    return { ok: true, valid: false };
  }

  // Perpanjang masa aktif sesi
  cache.put('admin_session_' + cleanToken, raw, SESSION_TTL_SECONDS);
  var parsed = JSON.parse(raw);
  return {
    ok: true,
    valid: true,
    username: parsed.username || 'admin'
  };
}

/**
 * Menghapus sesi Admin saat Logout.
 */
function logoutAdmin(token) {
  var cleanToken = String(token || '').trim();
  if (cleanToken) {
    CacheService.getScriptCache().remove('admin_session_' + cleanToken);
  }
  return { ok: true };
}

/**
 * Guard internal untuk memastikan seluruh operasi tulis/admin terautentikasi.
 */
function requireAdmin_(token) {
  var cleanToken = String(token || '').trim();
  if (!cleanToken) {
    throw new Error('Sesi Admin tidak ditemukan. Silakan login terlebih dahulu.');
  }
  var cache = CacheService.getScriptCache();
  var raw = cache.get('admin_session_' + cleanToken);
  if (!raw) {
    throw new Error('Sesi Admin telah berakhir. Silakan login ulang.');
  }
  cache.put('admin_session_' + cleanToken, raw, SESSION_TTL_SECONDS);
  return JSON.parse(raw);
}

// ============================================================================
// API ADMIN: OVERVIEW, PAKET, VIDEO & PENGATURAN
// ============================================================================

/**
 * Mengambil metrik ringkasan dashboard Admin dan pengaturan terkini.
 */
function getAdminOverview(token) {
  var session = requireAdmin_(token);
  var ss = getReadySpreadsheet_();

  var allPaket = readAllPaketRows_(ss);
  var allVideo = readAllVideoRows_(ss);

  var aktifPaket = 0;
  var nonaktifPaket = 0;
  for (var i = 0; i < allPaket.length; i++) {
    if (allPaket[i].status === 'Aktif') {
      aktifPaket++;
    } else {
      nonaktifPaket++;
    }
  }

  var aktifVideo = 0;
  var nonaktifVideo = 0;
  for (var j = 0; j < allVideo.length; j++) {
    if (allVideo[j].status === 'Aktif') {
      aktifVideo++;
    } else {
      nonaktifVideo++;
    }
  }

  return {
    ok: true,
    username: session.username || 'admin',
    metrics: {
      aktifPaket: aktifPaket,
      aktifVideo: aktifVideo,
      nonaktifTotal: nonaktifPaket + nonaktifVideo,
      totalPaket: allPaket.length,
      totalVideo: allVideo.length
    },
    settings: readSettingsMap_(ss)
  };
}

/**
 * Mengembalikan rekomendasi ID berikutnya untuk pratinjau di modal tambah data.
 */
function getNextIdPreview(token, entityType) {
  requireAdmin_(token);
  var ss = getReadySpreadsheet_();
  var type = String(entityType || '').toLowerCase();

  if (type === 'paket') {
    var sheetPaket = ss.getSheetByName(SHEET_NAMES.PAKET);
    return { ok: true, nextId: generateNextId_(sheetPaket, COL_PAKET.ID, 'PKT') };
  }
  if (type === 'video') {
    var sheetVideo = ss.getSheetByName(SHEET_NAMES.VIDEO);
    return { ok: true, nextId: generateNextId_(sheetVideo, COL_VIDEO.ID, 'VID') };
  }
  throw new Error('Tipe entitas ID tidak dikenal.');
}

/**
 * Menyimpan (Tambah atau Edit) data Paket Internet dengan LockService & flush().
 */
function savePaket(token, payload) {
  requireAdmin_(token);
  var data = payload || {};

  var nama = sanitizeText_(data.namaPaket);
  var kecepatan = sanitizeText_(data.kecepatan);
  var harga = parseDigits_(data.harga);
  var badge = sanitizeText_(data.badge);
  var fitur = sanitizeMultilinePipe_(data.fitur);
  var urutan = parseInt(data.urutan, 10);
  if (isNaN(urutan) || urutan < 1) {
    urutan = 1;
  }
  var status = (String(data.status || 'Aktif') === 'Nonaktif') ? 'Nonaktif' : 'Aktif';
  var requestedId = sanitizeText_(data.idPaket);
  var isEdit = Boolean(data.isEdit);

  if (!nama) {
    throw new Error('Nama Paket wajib diisi.');
  }
  if (!kecepatan) {
    throw new Error('Kecepatan paket (misal: 20 Mbps) wajib diisi.');
  }
  if (harga <= 0) {
    throw new Error('Harga paket harus lebih dari 0.');
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = getReadySpreadsheet_();
    var sheet = ss.getSheetByName(SHEET_NAMES.PAKET);
    var nowStr = getNowStr_();
    var rowIndex = -1;

    if (isEdit && requestedId) {
      rowIndex = findRowIndexById_(sheet, COL_PAKET.ID, requestedId);
    }

    var finalId = requestedId;
    if (rowIndex > 0) {
      var updatedRow = [
        finalId,
        nama,
        kecepatan,
        harga,
        badge,
        fitur,
        urutan,
        status,
        nowStr
      ];
      sheet.getRange(rowIndex, 1, 1, updatedRow.length).setValues([updatedRow]);
    } else {
      finalId = generateNextId_(sheet, COL_PAKET.ID, 'PKT');
      var newRow = [
        finalId,
        nama,
        kecepatan,
        harga,
        badge,
        fitur,
        urutan,
        status,
        nowStr
      ];
      sheet.appendRow(newRow);
    }

    SpreadsheetApp.flush();
    return {
      ok: true,
      item: {
        idPaket: finalId,
        namaPaket: nama,
        kecepatan: kecepatan,
        harga: harga,
        badge: badge,
        fitur: fitur,
        urutan: urutan,
        status: status,
        diperbaruiPada: nowStr
      }
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Mengubah status Aktif <-> Nonaktif pada Paket Internet.
 */
function togglePaketStatus(token, idPaket) {
  requireAdmin_(token);
  var targetId = sanitizeText_(idPaket);
  if (!targetId) {
    throw new Error('ID Paket tidak valid.');
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = getReadySpreadsheet_();
    var sheet = ss.getSheetByName(SHEET_NAMES.PAKET);
    var rowIndex = findRowIndexById_(sheet, COL_PAKET.ID, targetId);
    if (rowIndex < 2) {
      throw new Error('Paket dengan ID ' + targetId + ' tidak ditemukan.');
    }

    var currentStatus = sheet.getRange(rowIndex, COL_PAKET.STATUS + 1).getDisplayValue();
    var nextStatus = (currentStatus === 'Aktif') ? 'Nonaktif' : 'Aktif';
    var nowStr = getNowStr_();

    sheet.getRange(rowIndex, COL_PAKET.STATUS + 1).setValue(nextStatus);
    sheet.getRange(rowIndex, COL_PAKET.UPDATED_AT + 1).setValue(nowStr);
    SpreadsheetApp.flush();

    return {
      ok: true,
      idPaket: targetId,
      status: nextStatus,
      diperbaruiPada: nowStr
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menghapus Paket Internet dari Google Sheets.
 */
function deletePaket(token, idPaket) {
  requireAdmin_(token);
  var targetId = sanitizeText_(idPaket);
  if (!targetId) {
    throw new Error('ID Paket tidak valid.');
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = getReadySpreadsheet_();
    var sheet = ss.getSheetByName(SHEET_NAMES.PAKET);
    var rowIndex = findRowIndexById_(sheet, COL_PAKET.ID, targetId);
    if (rowIndex < 2) {
      throw new Error('Paket tidak ditemukan atau sudah dihapus.');
    }
    sheet.deleteRow(rowIndex);
    SpreadsheetApp.flush();
    return { ok: true, idPaket: targetId };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menyimpan (Tambah atau Edit) Video Edukasi YouTube dengan LockService & flush().
 */
function saveVideo(token, payload) {
  requireAdmin_(token);
  var data = payload || {};

  var judul = sanitizeText_(data.judulVideo);
  var kategori = sanitizeText_(data.kategori) || 'Tips Jaringan';
  var urlYoutube = sanitizeText_(data.urlYoutube);
  var deskripsi = sanitizeText_(data.deskripsi);
  var urutan = parseInt(data.urutan, 10);
  if (isNaN(urutan) || urutan < 1) {
    urutan = 1;
  }
  var status = (String(data.status || 'Aktif') === 'Nonaktif') ? 'Nonaktif' : 'Aktif';
  var requestedId = sanitizeText_(data.idVideo);
  var isEdit = Boolean(data.isEdit);

  if (!judul) {
    throw new Error('Judul Video wajib diisi.');
  }
  if (!urlYoutube) {
    throw new Error('Link YouTube wajib diisi.');
  }

  var youtubeId = extractYoutubeId_(urlYoutube);
  if (!youtubeId) {
    throw new Error('Link YouTube tidak valid. Gunakan link youtube.com/watch?v=..., youtu.be/..., atau youtube.com/shorts/...');
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = getReadySpreadsheet_();
    var sheet = ss.getSheetByName(SHEET_NAMES.VIDEO);
    var nowStr = getNowStr_();
    var rowIndex = -1;

    if (isEdit && requestedId) {
      rowIndex = findRowIndexById_(sheet, COL_VIDEO.ID, requestedId);
    }

    var finalId = requestedId;
    if (rowIndex > 0) {
      var updatedRow = [
        finalId,
        judul,
        kategori,
        urlYoutube,
        youtubeId,
        deskripsi,
        urutan,
        status,
        nowStr
      ];
      sheet.getRange(rowIndex, 1, 1, updatedRow.length).setValues([updatedRow]);
    } else {
      finalId = generateNextId_(sheet, COL_VIDEO.ID, 'VID');
      var newRow = [
        finalId,
        judul,
        kategori,
        urlYoutube,
        youtubeId,
        deskripsi,
        urutan,
        status,
        nowStr
      ];
      sheet.appendRow(newRow);
    }

    SpreadsheetApp.flush();
    return {
      ok: true,
      item: {
        idVideo: finalId,
        judulVideo: judul,
        kategori: kategori,
        urlYoutube: urlYoutube,
        youtubeId: youtubeId,
        deskripsi: deskripsi,
        urutan: urutan,
        status: status,
        diperbaruiPada: nowStr
      }
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Mengubah status Aktif <-> Nonaktif pada Video Edukasi.
 */
function toggleVideoStatus(token, idVideo) {
  requireAdmin_(token);
  var targetId = sanitizeText_(idVideo);
  if (!targetId) {
    throw new Error('ID Video tidak valid.');
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = getReadySpreadsheet_();
    var sheet = ss.getSheetByName(SHEET_NAMES.VIDEO);
    var rowIndex = findRowIndexById_(sheet, COL_VIDEO.ID, targetId);
    if (rowIndex < 2) {
      throw new Error('Video dengan ID ' + targetId + ' tidak ditemukan.');
    }

    var currentStatus = sheet.getRange(rowIndex, COL_VIDEO.STATUS + 1).getDisplayValue();
    var nextStatus = (currentStatus === 'Aktif') ? 'Nonaktif' : 'Aktif';
    var nowStr = getNowStr_();

    sheet.getRange(rowIndex, COL_VIDEO.STATUS + 1).setValue(nextStatus);
    sheet.getRange(rowIndex, COL_VIDEO.UPDATED_AT + 1).setValue(nowStr);
    SpreadsheetApp.flush();

    return {
      ok: true,
      idVideo: targetId,
      status: nextStatus,
      diperbaruiPada: nowStr
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menghapus Video Edukasi dari Google Sheets.
 */
function deleteVideo(token, idVideo) {
  requireAdmin_(token);
  var targetId = sanitizeText_(idVideo);
  if (!targetId) {
    throw new Error('ID Video tidak valid.');
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = getReadySpreadsheet_();
    var sheet = ss.getSheetByName(SHEET_NAMES.VIDEO);
    var rowIndex = findRowIndexById_(sheet, COL_VIDEO.ID, targetId);
    if (rowIndex < 2) {
      throw new Error('Video tidak ditemukan atau sudah dihapus.');
    }
    sheet.deleteRow(rowIndex);
    SpreadsheetApp.flush();
    return { ok: true, idVideo: targetId };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menyimpan pengaturan umum SJnet Hub (Nama Hub, Tagline, Nomor WA, Template Pesan).
 */
function saveHubSettings(token, payload) {
  requireAdmin_(token);
  var data = payload || {};

  var namaHub = sanitizeText_(data.namaHub) || 'SJnet Hub';
  var taglineHub = sanitizeText_(data.taglineHub) || 'Paket Internet Terkini & Edukasi Klien';
  var nomorWa = normalizePhone_(data.nomorWa);
  var pesanWaDefault = sanitizeText_(data.pesanWaDefault) ||
    'Halo Admin SJnet, saya tertarik berlangganan {paket} ({kecepatan}) harga {harga}. Mohon info pemasangan.';

  if (!nomorWa || nomorWa.length < 9) {
    throw new Error('Nomor WhatsApp Admin tidak valid. Gunakan format 08... atau 628...');
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = getReadySpreadsheet_();
    var sheet = ss.getSheetByName(SHEET_NAMES.SETTING);
    var nowStr = getNowStr_();

    upsertSettingRow_(sheet, 'namaHub', namaHub, nowStr);
    upsertSettingRow_(sheet, 'taglineHub', taglineHub, nowStr);
    upsertSettingRow_(sheet, 'nomorWa', nomorWa, nowStr);
    upsertSettingRow_(sheet, 'pesanWaDefault', pesanWaDefault, nowStr);

    SpreadsheetApp.flush();
    return {
      ok: true,
      settings: {
        namaHub: namaHub,
        taglineHub: taglineHub,
        nomorWa: nomorWa,
        pesanWaDefault: pesanWaDefault
      }
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Mengubah Username & Password Admin di ScriptProperties.
 */
function updateAdminAccount(token, payload) {
  requireAdmin_(token);
  var data = payload || {};

  var currentPassword = String(data.currentPassword || '');
  var newUsername = sanitizeText_(data.newUsername);
  var newPassword = String(data.newPassword || '');

  if (!currentPassword) {
    throw new Error('Password saat ini wajib diisi untuk konfirmasi.');
  }
  if (!newUsername || newUsername.length < 3) {
    throw new Error('Username baru minimal 3 karakter.');
  }

  initAdminCredentialsIfMissing_();
  var props = PropertiesService.getScriptProperties();
  var storedSalt = String(props.getProperty('ADMIN_PASSWORD_SALT') || '');
  var storedHash = String(props.getProperty('ADMIN_PASSWORD_HASH') || '');

  var verifyHash = computeSha256Hex_(storedSalt + ':' + currentPassword);
  if (verifyHash !== storedHash) {
    throw new Error('Password saat ini tidak cocok.');
  }

  props.setProperty('ADMIN_USERNAME', newUsername);
  if (newPassword) {
    if (newPassword.length < 6) {
      throw new Error('Password baru minimal 6 karakter.');
    }
    var freshSalt = Utilities.getUuid();
    props.setProperty('ADMIN_PASSWORD_SALT', freshSalt);
    props.setProperty('ADMIN_PASSWORD_HASH', computeSha256Hex_(freshSalt + ':' + newPassword));
  }

  // Perbarui username pada sesi aktif
  var cache = CacheService.getScriptCache();
  cache.put(
    'admin_session_' + String(token),
    JSON.stringify({ username: newUsername, loginAt: getNowStr_() }),
    SESSION_TTL_SECONDS
  );

  return {
    ok: true,
    username: newUsername,
    passwordUpdated: Boolean(newPassword)
  };
}

// ============================================================================
// HELPER INTERNAL (QUERY, INDEX MAPPING, ID GENERATOR & SANITASI)
// ============================================================================

/**
 * Mengambil Spreadsheet dan otomatis menjalankan setupDatabase() jika tab belum tersedia.
 */
function getReadySpreadsheet_() {
  var ss = getOrBindSpreadsheet_();
  var hasAll = ss.getSheetByName(SHEET_NAMES.PAKET) &&
    ss.getSheetByName(SHEET_NAMES.VIDEO) &&
    ss.getSheetByName(SHEET_NAMES.SETTING);

  if (!hasAll) {
    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      setupDatabase();
    } finally {
      lock.releaseLock();
    }
  }
  return ss;
}

/**
 * Membaca seluruh pengaturan Hub dalam bentuk object key-value.
 */
function readSettingsMap_(ss) {
  var sheet = ss.getSheetByName(SHEET_NAMES.SETTING);
  var defaults = {
    namaHub: 'SJnet Hub',
    taglineHub: 'Paket Internet Terkini & Pusat Edukasi Klien RT RW Net',
    nomorWa: '6281234567890',
    pesanWaDefault: 'Halo Admin SJnet, saya tertarik berlangganan {paket} ({kecepatan}) harga {harga}. Mohon info pemasangan.'
  };

  if (!sheet || sheet.getLastRow() < 2) {
    return defaults;
  }

  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 3).getDisplayValues();
  for (var i = 0; i < rows.length; i++) {
    var key = String(rows[i][COL_SETTING.KUNCI] || '').trim();
    var val = String(rows[i][COL_SETTING.NILAI] || '').trim();
    if (key && val) {
      defaults[key] = val;
    }
  }
  return defaults;
}

/**
 * Mengupdate atau menambahkan satu baris pengaturan di PengaturanHub.
 */
function upsertSettingRow_(sheet, key, value, nowStr) {
  var lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    var rows = sheet.getRange(2, 1, lastRow - 1, 3).getDisplayValues();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_SETTING.KUNCI] || '').trim() === key) {
        sheet.getRange(i + 2, 1, 1, 3).setValues([[key, value, nowStr]]);
        return;
      }
    }
  }
  sheet.appendRow([key, value, nowStr]);
}

/**
 * Membaca seluruh baris PaketInternet berbasis indeks kolom (COL_PAKET).
 */
function readAllPaketRows_(ss) {
  var sheet = ss.getSheetByName(SHEET_NAMES.PAKET);
  if (!sheet || sheet.getLastRow() < 2) {
    return [];
  }

  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 9).getDisplayValues();
  var items = [];
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var id = String(row[COL_PAKET.ID] || '').trim();
    if (!id) {
      continue;
    }
    var urutanNum = parseInt(row[COL_PAKET.URUTAN], 10);
    items.push({
      idPaket: id,
      namaPaket: String(row[COL_PAKET.NAMA] || '').trim(),
      kecepatan: String(row[COL_PAKET.KECEPATAN] || '').trim(),
      harga: parseDigits_(row[COL_PAKET.HARGA]),
      badge: String(row[COL_PAKET.BADGE] || '').trim(),
      fitur: String(row[COL_PAKET.FITUR] || '').trim(),
      urutan: isNaN(urutanNum) ? 999 : urutanNum,
      status: String(row[COL_PAKET.STATUS] || 'Aktif').trim(),
      diperbaruiPada: String(row[COL_PAKET.UPDATED_AT] || '').trim()
    });
  }

  items.sort(function (a, b) {
    if (a.urutan !== b.urutan) {
      return a.urutan - b.urutan;
    }
    return a.idPaket < b.idPaket ? -1 : (a.idPaket > b.idPaket ? 1 : 0);
  });

  return items;
}

/**
 * Query filter, search, dan pagination murni di backend untuk PaketInternet.
 */
function queryPaket_(ss, opts) {
  var all = readAllPaketRows_(ss);
  var q = String(opts.search || '').toLowerCase().trim();
  var statusFilter = String(opts.statusFilter || 'Aktif');
  var page = Math.max(1, parseInt(opts.page, 10) || 1);
  var limit = Math.max(1, Math.min(50, parseInt(opts.limit, 10) || 12));

  var filtered = [];
  for (var i = 0; i < all.length; i++) {
    var item = all[i];
    if (statusFilter !== 'Semua' && item.status !== statusFilter) {
      continue;
    }
    if (q) {
      var haystack = (
        item.idPaket + ' ' +
        item.namaPaket + ' ' +
        item.kecepatan + ' ' +
        item.badge + ' ' +
        item.fitur
      ).toLowerCase();
      if (haystack.indexOf(q) === -1) {
        continue;
      }
    }
    filtered.push(item);
  }

  var total = filtered.length;
  var offset = (page - 1) * limit;
  var paged = filtered.slice(offset, offset + limit);

  return {
    items: paged,
    total: total,
    page: page,
    limit: limit,
    hasMore: (offset + paged.length) < total
  };
}

/**
 * Membaca seluruh baris VideoEdukasi berbasis indeks kolom (COL_VIDEO).
 */
function readAllVideoRows_(ss) {
  var sheet = ss.getSheetByName(SHEET_NAMES.VIDEO);
  if (!sheet || sheet.getLastRow() < 2) {
    return [];
  }

  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 9).getDisplayValues();
  var items = [];
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var id = String(row[COL_VIDEO.ID] || '').trim();
    if (!id) {
      continue;
    }
    var urlYoutube = String(row[COL_VIDEO.URL_YOUTUBE] || '').trim();
    var youtubeId = String(row[COL_VIDEO.YOUTUBE_ID] || '').trim() || extractYoutubeId_(urlYoutube);
    var urutanNum = parseInt(row[COL_VIDEO.URUTAN], 10);

    items.push({
      idVideo: id,
      judulVideo: String(row[COL_VIDEO.JUDUL] || '').trim(),
      kategori: String(row[COL_VIDEO.KATEGORI] || 'Tips Jaringan').trim(),
      urlYoutube: urlYoutube,
      youtubeId: youtubeId,
      deskripsi: String(row[COL_VIDEO.DESKRIPSI] || '').trim(),
      urutan: isNaN(urutanNum) ? 999 : urutanNum,
      status: String(row[COL_VIDEO.STATUS] || 'Aktif').trim(),
      diperbaruiPada: String(row[COL_VIDEO.UPDATED_AT] || '').trim()
    });
  }

  items.sort(function (a, b) {
    if (a.urutan !== b.urutan) {
      return a.urutan - b.urutan;
    }
    return a.idVideo < b.idVideo ? -1 : (a.idVideo > b.idVideo ? 1 : 0);
  });

  return items;
}

/**
 * Query filter kategori, search, dan pagination murni di backend untuk VideoEdukasi.
 */
function queryVideo_(ss, opts) {
  var all = readAllVideoRows_(ss);
  var q = String(opts.search || '').toLowerCase().trim();
  var cat = String(opts.category || 'Semua').trim();
  var statusFilter = String(opts.statusFilter || 'Aktif');
  var page = Math.max(1, parseInt(opts.page, 10) || 1);
  var limit = Math.max(1, Math.min(50, parseInt(opts.limit, 10) || 12));

  var categoryMap = {};
  var categories = [];
  var filtered = [];

  for (var i = 0; i < all.length; i++) {
    var item = all[i];
    if (statusFilter !== 'Semua' && item.status !== statusFilter) {
      continue;
    }
    if (item.kategori && !categoryMap[item.kategori]) {
      categoryMap[item.kategori] = true;
      categories.push(item.kategori);
    }
    if (cat && cat !== 'Semua' && item.kategori !== cat) {
      continue;
    }
    if (q) {
      var haystack = (
        item.idVideo + ' ' +
        item.judulVideo + ' ' +
        item.kategori + ' ' +
        item.deskripsi
      ).toLowerCase();
      if (haystack.indexOf(q) === -1) {
        continue;
      }
    }
    filtered.push(item);
  }

  var total = filtered.length;
  var offset = (page - 1) * limit;
  var paged = filtered.slice(offset, offset + limit);

  return {
    items: paged,
    categories: categories,
    total: total,
    page: page,
    limit: limit,
    hasMore: (offset + paged.length) < total
  };
}

/**
 * Mencari indeks baris fisik di Google Sheets (1-based) berdasarkan ID di kolom tertentu.
 */
function findRowIndexById_(sheet, idColIndex, targetId) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return -1;
  }
  var idValues = sheet.getRange(2, idColIndex + 1, lastRow - 1, 1).getDisplayValues();
  for (var i = 0; i < idValues.length; i++) {
    if (String(idValues[i][0] || '').trim() === targetId) {
      return i + 2;
    }
  }
  return -1;
}

/**
 * Generator ID unik sekuensial (PREFIX-YYYYMM-XXX) berdasarkan nilai tertinggi (MAX + 1).
 */
function generateNextId_(sheet, idColIndex, prefix) {
  var ym = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMM');
  var pattern = new RegExp('^' + prefix + '-' + ym + '-(\\d+)$');
  var maxSeq = 0;

  if (sheet && sheet.getLastRow() >= 2) {
    var colValues = sheet.getRange(2, idColIndex + 1, sheet.getLastRow() - 1, 1).getDisplayValues();
    for (var i = 0; i < colValues.length; i++) {
      var val = String(colValues[i][0] || '').trim();
      var match = val.match(pattern);
      if (match && match[1]) {
        var seq = parseInt(match[1], 10);
        if (!isNaN(seq) && seq > maxSeq) {
          maxSeq = seq;
        }
      }
    }
  }

  var nextNum = maxSeq + 1;
  var padded = String(nextNum);
  while (padded.length < 3) {
    padded = '0' + padded;
  }
  return prefix + '-' + ym + '-' + padded;
}

/**
 * Mengekstrak 11-karakter YouTube Video ID dari berbagai format URL YouTube.
 */
function extractYoutubeId_(url) {
  var raw = String(url || '').trim();
  if (!raw) {
    return '';
  }
  if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) {
    return raw;
  }
  var match = raw.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|v\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i);
  return (match && match[1]) ? match[1] : '';
}

/**
 * Menormalkan nomor telepon Indonesia menjadi format 628xxx untuk tautan wa.me.
 */
function normalizePhone_(raw) {
  var digits = String(raw || '').replace(/[^\d]/g, '');
  if (!digits) {
    return '';
  }
  if (digits.indexOf('0') === 0) {
    digits = '62' + digits.substring(1);
  } else if (digits.indexOf('8') === 0) {
    digits = '62' + digits;
  }
  return digits;
}

function parseDigits_(val) {
  var digits = String(val || '').replace(/[^\d]/g, '');
  return digits ? parseInt(digits, 10) : 0;
}

function sanitizeText_(val) {
  return String(val || '').replace(/[\r\n]+/g, ' ').trim();
}

function sanitizeMultilinePipe_(val) {
  var raw = String(val || '').trim();
  if (!raw) {
    return '';
  }
  var lines = raw.split(/\r?\n|\|/);
  var cleaned = [];
  for (var i = 0; i < lines.length; i++) {
    var part = lines[i].trim();
    if (part) {
      cleaned.push(part);
    }
  }
  return cleaned.join('|');
}

function getNowStr_() {
  return Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');
}
