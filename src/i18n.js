// Enjin Dwibahasa Bersih (BM <-> EN) — Mengekalkan istilah piawai AutoCAD & bebas ralat substring
const RAW_EN_PAIRS = [
  ['Klik objek atau seret kotak pilihan:', 'Click an object or drag a selection box:'],
  ['Kiri → Kanan: Biru (Window)', 'Left → Right: Blue (Window)'],
  ['Kanan → Kiri: Hijau (Crossing)', 'Right → Left: Green (Crossing)'],
  ['Tiada objek dipilih.', 'No object selected.'],
  ['Tiada objek dipilih', 'No object selected'],
  ['Contoh Persimpangan', 'Sample Junction'],
  ['Simulasi Kinrara 5A', 'Kinrara 5A Sim'],
  ['Skematik & Blok Pro', 'Schematic & Pro Blocks'],
  ['Tapak, Geometri & Trafik', 'Site, Geometry & Traffic'],
  ['Kerja Berat & Plot', 'Heavy-Duty & Plot'],
  ['Alat AutoCAD Pro', 'AutoCAD Pro Tools'],
  ['Pelan Tapak (Kinrara)', 'Site Plan (Kinrara)'],
  ['Skematik Elektrik 8G', '8G Electrical Schematic'],
  ['Layout1 (Pelan Tapak)', 'Layout1 (Site Plan)'],
  ['Layout2 (Skematik 8G)', 'Layout2 (8G Schematic)'],
  ['Layout1 (A3 Sheet)', 'Layout1 (A3 Sheet)'],
  ['Muat Turun & Kemaskini', 'Download & Update'],
  ['Semak Kemaskini', 'Check for Updates'],
  ['Kemaskini Tersedia', 'Update Available'],
  ['Anda menggunakan versi terkini', 'You are using the latest version'],
  ['Cari & Ganti Teks', 'Find & Replace Text'],
  ['Cari & Pilih', 'Find & Select'],
  ['Ganti Semua', 'Replace All'],
  ['Ganti dengan:', 'Replace with:'],
  ['Cari teks:', 'Find text:'],
  ['Padanan huruf besar/kecil', 'Match case'],
  ['Taip teks untuk menyemak padanan.', 'Type text to check matches.'],
  ['Pilih Pukal Bersyarat', 'Quick Select'],
  ['Tambah kepada pilihan semasa', 'Append to current selection'],
  ['Pilih Objek', 'Select Objects'],
  ['Semua Helaian Multi-Layout', 'All Multi-Layout Sheets'],
  ['Helaian Aktif Sahaja', 'Active Sheet Only'],
  ['Plot PDF Rasmi', 'Official PDF Plot'],
  ['Julat Helaian:', 'Sheet Range:'],
  ['Saiz Kertas:', 'Paper Size:'],
  ['Saiz Kertas', 'Paper Size'],
  ['Gaya Plot', 'Plot Style'],
  ['Warna Penuh', 'Full Color'],
  ['Kontras Kertas Putih', 'White Paper Contrast'],
  ['Hitam-Putih Tajam', 'Crisp Monochrome'],
  ['Penyerahan Rasmi', 'Official Submission'],
  ['Skala Kelabu', 'Grayscale'],
  ['Eksport PDF', 'Export PDF'],
  ['Eksport CSV', 'Export CSV'],
  ['Eksport BOQ', 'Export BOQ'],
  ['Title Block Rasmi', 'Official Title Block'],
  ['Tajuk Helaian Ini', 'Sheet Title'],
  ['Nama Projek', 'Project Name'],
  ['Tajuk Projek', 'Project Title'],
  ['No. Lukisan', 'Drawing No.'],
  ['Dilukis Oleh', 'Drawn By'],
  ['Disemak Oleh', 'Checked By'],
  ['Diluluskan Oleh', 'Approved By'],
  ['Sunting Teks', 'Edit Text'],
  ['Kandungan Teks', 'Text Content'],
  ['Tinggi Teks', 'Text Height'],
  ['Sudut Putaran', 'Rotation Angle'],
  ['Jana Legend', 'Generate Legend'],
  ['Jana SLD', 'Generate SLD'],
  ['Kira Semula', 'Recalculate'],
  ['Jumlah Keseluruhan', 'Grand Total'],
  ['Harga Seunit', 'Unit Price'],
  ['Panjang Kabel', 'Cable Length'],
  ['Lapisan Aktif', 'Active Layer'],
  ['Tambah Lapisan', 'Add Layer'],
  ['Jenis Objek', 'Object Type'],
  ['Nama Blok', 'Block Name'],
  ['Skala: Auto Fit', 'Scale: Auto Fit'],
  ['Skala 1:', 'Scale 1:'],
  ['Paip ML', 'Pipe ML'],
  ['Blok (B)', 'Block (B)'],
  ['Teks (ED)', 'Text (ED)'],
  ['muka surat', 'pages'],
  ['Taip arahan', 'Type command'],
  ['Landskap', 'Landscape'],
  ['Koordinat', 'Coordinates'],
  ['Keluasan', 'Area'],
  ['Kuantiti', 'Qty'],
  ['Lapisan', 'Layer'],
  ['Panjang', 'Length'],
  ['Putaran', 'Rotation'],
  ['Rumput', 'Grass'],
  ['Simpan', 'Save'],
  ['Padam', 'Erase'],
  ['Tutup', 'Close'],
  ['Batal', 'Cancel'],
  ['Warna', 'Color'],
  ['Lebar', 'Width'],
  ['Tinggi', 'Height'],
  ['Jejari', 'Radius'],
  ['Sudut', 'Angle'],
  ['Skala', 'Scale'],
  ['Jumlah', 'Total'],
  ['Tarikh', 'Date'],
  ['Semua', 'All'],
  ['Jenis', 'Type'],
  ['dipilih', 'selected'],
  ['objek', 'objects'],
  ['Baru', 'New'],
  ['Buka', 'Open'],
  ['Teks', 'Text'],
  ['Guna', 'Apply']
];

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const EN_RULES = RAW_EN_PAIRS
  .sort((a, b) => b[0].length - a[0].length)
  .map(([bm, en]) => {
    const pre = /^[A-Za-z0-9]/.test(bm) ? '(?<![A-Za-z0-9_])' : '';
    const suf = /[A-Za-z0-9]$/.test(bm) ? '(?![A-Za-z0-9_])' : '';
    return [new RegExp(pre + esc(bm) + suf, 'g'), en];
  });

const FILE_RE = /\.(ncad|dxf|dwg|pdf|exe|json|png|jpg|jpeg)\b/i;

export function createI18n(initialLang = 'bm') {
  let lang = initialLang === 'en' ? 'en' : 'bm';
  const origText = new WeakMap();
  const lastText = new WeakMap();
  const origAttr = new WeakMap();
  let busy = false;

  const toEn = (s) => {
    if (!s || FILE_RE.test(s)) return s;
    let out = s;
    for (const [re, en] of EN_RULES) out = out.replace(re, en);
    out = out.replace(/\b1 objects\b/g, '1 object');
    return out;
  };

  const skipNode = (node) => {
    const p = node.parentElement;
    if (!p) return true;
    if (['SCRIPT', 'STYLE', 'CANVAS', 'CODE', 'PRE'].includes(p.tagName)) return true;
    if (p.closest('#cmd-log, .doc-tabs, #doc-tabs, .dtab, .tab-bar, #tab-bar, .brand, #doc-name, [data-no-i18n]')) return true;
    const v = node.nodeValue || '';
    if (!v.trim() || FILE_RE.test(v)) return true;
    return false;
  };

  const processTextNode = (node) => {
    if (skipNode(node)) return;
    const cur = node.nodeValue;
    if (!origText.has(node) || cur !== lastText.get(node)) {
      origText.set(node, cur);
    }
    const base = origText.get(node);
    const next = lang === 'en' ? toEn(base) : base;
    lastText.set(node, next);
    if (cur !== next) node.nodeValue = next;
  };

  const processElementAttrs = (el) => {
    if (!el || el.nodeType !== 1) return;
    if (el.closest?.('#cmd-log, [data-no-i18n]')) return;
    for (const attr of ['title', 'placeholder']) {
      if (!el.hasAttribute(attr)) continue;
      const cur = el.getAttribute(attr) || '';
      let rec = origAttr.get(el);
      if (!rec) { rec = {}; origAttr.set(el, rec); }
      if (!(attr in rec) || cur !== rec[attr + '_last']) rec[attr] = cur;
      const next = lang === 'en' ? toEn(rec[attr]) : rec[attr];
      rec[attr + '_last'] = next;
      if (cur !== next) el.setAttribute(attr, next);
    }
  };

  const applyTree = (root = document.body) => {
    if (!root || busy) return;
    busy = true;
    try {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) processTextNode(n);
      if (root.nodeType === 1) {
        processElementAttrs(root);
        root.querySelectorAll('[title],[placeholder]').forEach(processElementAttrs);
      }
    } finally {
      busy = false;
    }
  };

  const observer = new MutationObserver((muts) => {
    if (busy || lang !== 'en') return;
    busy = true;
    try {
      for (const m of muts) {
        if (m.type === 'characterData') {
          processTextNode(m.target);
        } else if (m.type === 'childList') {
          m.addedNodes.forEach((nd) => {
            if (nd.nodeType === 3) processTextNode(nd);
            else if (nd.nodeType === 1) {
              const w = document.createTreeWalker(nd, NodeFilter.SHOW_TEXT);
              let tn;
              while ((tn = w.nextNode())) processTextNode(tn);
              processElementAttrs(nd);
              nd.querySelectorAll?.('[title],[placeholder]').forEach(processElementAttrs);
            }
          });
        }
      }
    } finally {
      busy = false;
    }
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });

  return {
    getLang: () => lang,
    setLang: (nextLang) => {
      lang = nextLang === 'en' ? 'en' : 'bm';
      localStorage.setItem('netcad_lang', lang);
      applyTree(document.body);
      const ci = document.getElementById('cmd-input');
      if (ci) {
        const ph = lang === 'en'
          ? 'Type command (L, PL, M, S, ML, ED, B, XREF, AL, PE, DIV, ME, HP, UCS, PHASING, PLOT)...'
          : 'Taip arahan (L, PL, M, S, ML, ED, B, XREF, AL, PE, DIV, ME, HP, UCS, PHASING, PLOT)...';
        ci.placeholder = ph;
        origAttr.set(ci, { placeholder: ph, placeholder_last: ph });
      }
    }
  };
}
