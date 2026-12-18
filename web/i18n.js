(() => {
  const STORAGE_KEY = 'aispite_ui_lang';
  const DICT = {
    'ยังไม่เชื่อมต่อ': 'Disconnected',
    'ทุกคำสั่งไปหา Shopee และ Flow ผ่าน extension เท่านั้น': 'All Shopee and Google Flow actions run through the Chrome extension',
    'หาสินค้า Shopee': 'Shopee Product Finder',
    'คำค้น': 'Keyword',
    'จำนวน': 'Limit',
    'ราคาต่ำสุด': 'Min Price',
    'ราคาสูงสุด': 'Max Price',
    'ค้นหา': 'Search',
    'เลือกทั้งหมด': 'Select All',
    'ส่งลิงก์ที่เลือกไปสแกน': 'Send Selected to Scan',
    '🎬 ส่งไปคิว': '🎬 Send to Queue',
    'คัดลอกลิงก์': 'Copy Links',
    'สแกนรายละเอียดสินค้า': 'Scan Product Details',
    'สแกน': 'Scan',
    '⚙ ตั้งค่า Prompt': '⚙ Prompt Settings',
    '🎬 ส่งสร้างวิดีโอทั้งหมด': '🎬 Generate Videos for All',
    'ล้างสินค้าทั้งหมด': 'Clear All Products',
    'ตั้งค่า Prompt': 'Prompt Settings',
    '💾 บันทึกการตั้งค่า': '💾 Save Settings',
    'โมเดลวิดีโอ': 'Video Model',
    'โมเดลภาพ Storyboard': 'Storyboard Image Model',
    'ความต่อเนื่องของตัวละคร': 'Character Consistency',
    'รูปแบบฉาก': 'Scene Mode',
    'ขนาด': 'Aspect Ratio',
    'จำนวนฉาก': 'Scene Count',
    'ข้อความในวิดีโอ': 'Text Overlay Mode',
  };
  const origT = new WeakMap();
  let lang = localStorage.getItem(STORAGE_KEY) === 'th' ? 'th' : 'en';

  function applyLang(next) {
    lang = next === 'th' ? 'th' : 'en';
    localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.lang = lang;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const tag = n.parentElement?.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE') continue;
      if (!origT.has(n)) origT.set(n, n.nodeValue);
      const raw = origT.get(n);
      const tr = raw.trim();
      if (tr && lang === 'en' && DICT[tr]) n.nodeValue = raw.replace(tr, DICT[tr]);
      else if (lang === 'th') n.nodeValue = raw;
    }
    const th = document.getElementById('ai-lang-th');
    const en = document.getElementById('ai-lang-en');
    if (th && en) {
      th.style.background = lang === 'th' ? '#3b82f6' : 'transparent';
      th.style.color = lang === 'th' ? '#fff' : '#94a3b8';
      en.style.background = lang === 'en' ? '#3b82f6' : 'transparent';
      en.style.color = lang === 'en' ? '#fff' : '#94a3b8';
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const hdr = document.querySelector('header, .topbar, .appbar, body > div');
    if (hdr && !document.getElementById('ai-lang-toggle')) {
      const box = document.createElement('div');
      box.id = 'ai-lang-toggle';
      box.style.cssText = 'display:inline-flex;background:#0f172a;border:1px solid #334155;border-radius:8px;padding:2px;gap:2px;margin-left:auto;';
      box.innerHTML =
        '<button type="button" id="ai-lang-th" style="border:none;padding:4px 8px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;">TH</button>' +
        '<button type="button" id="ai-lang-en" style="border:none;padding:4px 8px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;">ENG</button>';
      hdr.appendChild(box);
      document.getElementById('ai-lang-th').addEventListener('click', () => applyLang('th'));
      document.getElementById('ai-lang-en').addEventListener('click', () => applyLang('en'));
    }
    applyLang(lang);
  });
})();
