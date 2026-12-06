/**
 * SJnet Hub — Skrip Inisialisasi & Safe Migration Database (Google Sheets)
 * Jalankan fungsi setupDatabase() satu kali di Google Apps Script Editor
 * untuk menyiapkan seluruh tab sheet, kolom baku, data contoh awal (jika kosong),
 * dan akun Admin default di ScriptProperties.
 */

var SETUP_SHEET_NAMES = {
  PAKET: 'PaketInternet',
  VIDEO: 'VideoEdukasi',
  SETTING: 'PengaturanHub'
};

/**
 * Menambahkan menu khusus di Google Sheets saat spreadsheet dibuka.
 */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('SJnet Hub')
      .addItem('Inisialisasi / Migrasi Database', 'setupDatabase')
      .addToUi();
  } catch (err) {
    Logger.log('onOpen dilewati: ' + err.message);
  }
}

/**
 * Fungsi utama inisialisasi database yang aman dijalankan berulang kali (Idempoten).
 * Tidak menghapus atau menimpa data pengguna yang sudah ada.
 */
function setupDatabase() {
  var ss = getOrBindSpreadsheet_();
  var nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');
  var ym = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMM');

  // 1. Sheet PaketInternet (Tanpa underscore)
  var paketHeaders = [
    'IdPaket',
    'NamaPaket',
    'Kecepatan',
    'Harga',
    'Badge',
    'Fitur',
    'Urutan',
    'Status',
    'DiperbaruiPada'
  ];
  var paketSeed = [
    [
      'PKT-' + ym + '-001',
      'Paket Hemat Rumahan',
      '10 Mbps',
      120000,
      'Hemat',
      'Unlimited Tanpa FUP|Cocok untuk 1-3 Perangkat|Support WhatsApp Fast Respon',
      1,
      'Aktif',
      nowStr
    ],
    [
      'PKT-' + ym + '-002',
      'Paket Keluarga Stabil',
      '20 Mbps',
      165000,
      'Terlaris',
      'Unlimited Tanpa FUP|Stabil Streaming HD & Belajar|Gratis Konsultasi Setting WiFi',
      2,
      'Aktif',
      nowStr
    ],
    [
      'PKT-' + ym + '-003',
      'Paket Super Lancar',
      '35 Mbps',
      225000,
      'Populer',
      'Unlimited Tanpa FUP|Prioritas Jalur Gaming & WFH|Dukungan Multi-Perangkat',
      3,
      'Aktif',
      nowStr
    ]
  ];
  ensureSheetSafe_(ss, SETUP_SHEET_NAMES.PAKET, paketHeaders, paketSeed);

  // 2. Sheet VideoEdukasi (Tanpa underscore)
  var videoHeaders = [
    'IdVideo',
    'JudulVideo',
    'Kategori',
    'UrlYoutube',
    'YoutubeId',
    'Deskripsi',
    'Urutan',
    'Status',
    'DiperbaruiPada'
  ];
  var videoSeed = [
    [
      'VID-' + ym + '-001',
      'Cara Mengenal Cara Kerja WiFi & Penempatan Router Optimal',
      'Setting WiFi',
      'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
      'aqz-KE-bpKQ',
      'Panduan menempatkan router di rumah agar sinyal WiFi merata ke seluruh ruangan dan minim gangguan tembok.',
      1,
      'Aktif',
      nowStr
    ],
    [
      'VID-' + ym + '-002',
      'Langkah Awal Mengatasi Koneksi WiFi Melambat di Rumah',
      'Troubleshooting',
      'https://www.youtube.com/watch?v=M7lc1UVf-VE',
      'M7lc1UVf-VE',
      'Tips sederhana melakukan restart berkala, cek jumlah perangkat terhubung, dan membedakan gangguan lokal vs pusat.',
      2,
      'Aktif',
      nowStr
    ],
    [
      'VID-' + ym + '-003',
      'Tips Keamanan Jaringan & Rutin Mengganti Password WiFi',
      'Tips Jaringan',
      'https://www.youtube.com/watch?v=ysz5S6PUM-U',
      'ysz5S6PUM-U',
      'Pentingnya memakai password yang kuat agar bandwidth internet keluarga tidak dipakai orang lain tanpa izin.',
      3,
      'Aktif',
      nowStr
    ]
  ];
  ensureSheetSafe_(ss, SETUP_SHEET_NAMES.VIDEO, videoHeaders, videoSeed);

  // 3. Sheet PengaturanHub (Tanpa underscore)
  var settingHeaders = [
    'Kunci',
    'Nilai',
    'DiperbaruiPada'
  ];
  var settingSeed = [
    ['namaHub', 'SJnet Hub', nowStr],
    ['taglineHub', 'Paket Internet Terkini & Pusat Edukasi Klien RT RW Net', nowStr],
    ['nomorWa', '6281234567890', nowStr],
    ['pesanWaDefault', 'Halo Admin SJnet, saya tertarik berlangganan {paket} ({kecepatan}) harga {harga}. Mohon info pemasangan.', nowStr]
  ];
  ensureSheetSafe_(ss, SETUP_SHEET_NAMES.SETTING, settingHeaders, settingSeed);

  // 4. Inisialisasi kredensial awal Admin di ScriptProperties (hanya jika belum ada)
  initAdminCredentialsIfMissing_();

  SpreadsheetApp.flush();
  Logger.log('Setup database SJnet Hub selesai.');
  return {
    ok: true,
    message: 'Database SJnet Hub berhasil diinisialisasi & disinkronkan.',
    spreadsheetId: ss.getId()
  };
}

/**
 * Mengambil Spreadsheet aktif atau membuat/mengikat SpreadsheetId di ScriptProperties.
 */
function getOrBindSpreadsheet_() {
  var props = PropertiesService.getScriptProperties();
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) {
    props.setProperty('SPREADSHEET_ID', active.getId());
    return active;
  }

  var savedId = props.getProperty('SPREADSHEET_ID');
  if (savedId) {
    return SpreadsheetApp.openById(savedId);
  }

  var created = SpreadsheetApp.create('Database SJnet Hub');
  props.setProperty('SPREADSHEET_ID', created.getId());
  return created;
}

/**
 * Safe Migration untuk satu tab sheet:
 * - Tidak pernah menghapus atau membersihkan sheet yang sudah ada.
 * - Menambahkan kolom header baru di paling kanan jika skema bertambah.
 * - Mengisi data awal hanya jika sheet baru dibuat atau benar-benar kosong.
 */
function ensureSheetSafe_(ss, sheetName, headers, seedRows) {
  var sheet = ss.getSheetByName(sheetName);
  var isNew = false;

  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    isNew = true;
  }

  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();

  if (lastRow === 0 || lastCol === 0) {
    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setValues([headers]);
    styleHeaderRow_(sheet, headers.length);
    lastRow = 1;
  } else {
    var existingHeaders = sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
    if (headers.length > existingHeaders.length) {
      var extraHeaders = headers.slice(existingHeaders.length);
      var extraRange = sheet.getRange(1, existingHeaders.length + 1, 1, extraHeaders.length);
      extraRange.setValues([extraHeaders]);
      styleHeaderRow_(sheet, headers.length);
    }
  }

  if ((isNew || lastRow <= 1) && seedRows && seedRows.length > 0) {
    sheet.getRange(2, 1, seedRows.length, headers.length).setValues(seedRows);
  }
}

/**
 * Memberi tampilan rapi pada baris header Google Sheets.
 */
function styleHeaderRow_(sheet, colCount) {
  var range = sheet.getRange(1, 1, 1, colCount);
  range.setBackground('#0F172A');
  range.setFontColor('#FFFFFF');
  range.setFontWeight('bold');
  range.setVerticalAlignment('middle');
  sheet.setFrozenRows(1);
}

/**
 * Menginisialisasi Username & Password Admin awal di ScriptProperties
 * hanya jika belum pernah diatur sebelumnya.
 * Default awal: username = 'admin', password = 'sjnet123'
 */
function initAdminCredentialsIfMissing_() {
  var props = PropertiesService.getScriptProperties();
  var existingUser = props.getProperty('ADMIN_USERNAME');
  var existingHash = props.getProperty('ADMIN_PASSWORD_HASH');
  var existingSalt = props.getProperty('ADMIN_PASSWORD_SALT');

  if (!existingUser) {
    props.setProperty('ADMIN_USERNAME', 'admin');
  }
  if (!existingSalt) {
    existingSalt = Utilities.getUuid();
    props.setProperty('ADMIN_PASSWORD_SALT', existingSalt);
  }
  if (!existingHash) {
    props.setProperty('ADMIN_PASSWORD_HASH', computeSha256Hex_(existingSalt + ':sjnet123'));
  }
}

/**
 * Menghitung hash SHA-256 dalam format hex string.
 */
function computeSha256Hex_(input) {
  var rawHash = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(input || ''),
    Utilities.Charset.UTF_8
  );
  var hex = '';
  for (var i = 0; i < rawHash.length; i++) {
    var byteVal = rawHash[i];
    if (byteVal < 0) {
      byteVal += 256;
    }
    var byteHex = byteVal.toString(16);
    if (byteHex.length === 1) {
      hex += '0';
    }
    hex += byteHex;
  }
  return hex;
}
