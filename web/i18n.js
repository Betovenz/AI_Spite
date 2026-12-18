(() => {
  const STORAGE_KEY = 'aispite_ui_lang';
  const DICT = {
    'ยังไม่เชื่อมต่อ': 'Disconnected',
    'ทุกคำสั่งไปหา Shopee และ Flow ผ่าน extension เท่านั้น': 'All Shopee and Google Flow actions run through the Chrome extension',
    'หาสินค้า': 'Find Products',
    'สแกนสินค้า': 'Scan Products',
    'คิว & ผลงาน': 'Queue & Output',
    'ประวัติ': 'History',
    'หาสินค้า Shopee': 'Shopee Product Finder',
    'ค้นหาแล้วให้ระบบวิเคราะห์ให้คะแนน — ยอดขาย เรตติ้ง ราคา และค่าคอมฯ': 'Search and auto-score products by sales, rating, price, and commission.',
    'คำค้น': 'Keyword',
    'จำนวน': 'Limit',
    'ราคาต่ำสุด': 'Min Price',
    'ราคาสูงสุด': 'Max Price',
    'ค้นหา': 'Search',
    'ดึงค่าคอมฯ (ต้องล็อกอิน Affiliate)': 'Fetch Commission (Requires Affiliate Login)',
    'น้ำหนักการให้คะแนน': 'Scoring Weights',
    'คะแนนเป็นการเทียบกันภายในผลค้นหาชุดนี้ ไม่ใช่คะแนนคุณภาพสินค้าแบบสัมบูรณ์': 'Scores are relative within this search result set.',
    'เลือกทั้งหมด': 'Select All',
    'ส่งลิงก์ที่เลือกไปสแกน': 'Send Selected to Scan',
    '🎬 ส่งไปคิว': '🎬 Send to Queue',
    'คัดลอกลิงก์': 'Copy Links',
    'สแกนรายละเอียดสินค้า': 'Scan Product Details',
    'วางลิงก์สินค้า (บรรทัดละ 1 ลิงก์ หรือคั่นด้วยเว้นวรรค) — รับลิงก์ย่อ s.shopee.co.th ได้': 'Paste product URLs (one per line or space-separated; s.shopee.co.th supported).',
    'สแกน': 'Scan',
    '⚙ ตั้งค่า Prompt': '⚙ Prompt Settings',
    '🎬 ส่งสร้างวิดีโอทั้งหมด': '🎬 Generate Videos for All',
    'ล้างสินค้าทั้งหมด': 'Clear All Products',
    'ตั้งค่า Prompt': 'Prompt Settings',
    'ตั้งค่านี้ครั้งเดียว ใช้กับทุกสินค้าที่กด "สร้างวิดีโอ" หรือ "ส่งสร้างวิดีโอทั้งหมด" จากหน้าสแกนสินค้า — บันทึกอัตโนมัติทุกครั้งที่เปลี่ยนค่า': 'Saved automatically and applied to all video generation jobs from the Product Scanner.',
    '💾 บันทึกการตั้งค่า': '💾 Save Settings',
    '1. รายละเอียดคลิป': '1. Clip Details',
    '2. โมเดลและขนาด': '2. Model & Aspect Ratio',
    'โมเดลวิดีโอ': 'Video Model',
    'โมเดลภาพ Storyboard': 'Storyboard Image Model',
    'ความต่อเนื่องของตัวละคร': 'Character Consistency',
    'สุ่มตัวละครตามแต่ละฉาก': 'Random character per scene',
    'ใช้ตัวละครคนเดียวกัน': 'Consistent character',
    'โหมดคนเดียวกันจะสร้างภาพ identity ก่อน Storyboard': 'Consistent mode generates a character identity sheet before the storyboard.',
    'รูปแบบฉาก': 'Scene Mode',
    'แยกฉาก แล้วรวมท้ายงาน': 'Separate scenes, merge at end',
    'ต่อเนื่องด้วย Extended': 'Continuous via Flow Extended',
    'ขนาด': 'Aspect Ratio',
    'จำนวนฉาก': 'Scene Count',
    'จำนวนคิวพร้อมกัน': 'Concurrent Queues',
    'ข้อความในวิดีโอ': 'Text Overlay Mode',
    '3. Prompt เพิ่มเติม (ไม่บังคับ)': '3. Extra Prompt (Optional)',
    '4. Prompt วิดีโอรายฉาก (ไม่บังคับ)': '4. Per-Scene Video Prompts (Optional)',
    'เว้นว่างเพื่อใช้ Prompt ค่าเริ่มต้น ระบบจะต่อข้อความที่กรอกไว้ท้าย Prompt ของฉากนั้น': 'Leave blank to use default prompts; custom text is appended to that scene prompt.',
    'ตัวอย่าง Prompt': 'Sample Prompt',
    '🎲 สุ่มสินค้าใหม่': '🎲 Pick Random Product',
    'สุ่มจากสินค้าที่สแกนไว้ ใช้ค่าตั้งค่าปัจจุบัน — เปลี่ยนค่าด้านซ้ายแล้วดูผลได้ทันที': 'Picks a scanned product using current settings so you can preview immediately.',
    'รันทีละงานโดยตั้งใจ — ยิงพร้อมกันหลายงาน Flow จะมองว่าเป็นบอท': 'Runs sequentially to avoid triggering Flow anti-bot limits.',
    '▶ รันคิว': '▶ Run Queue',
    '■ หยุด': '■ Stop',
    'ล้างงานที่จบแล้ว': 'Clear Finished',
    'ล้าง Failed': 'Clear Failed',
    'ลองใหม่ทั้งหมด': 'Retry All',
    'เริ่มคิวอัตโนมัติเมื่อส่งงานเข้าคิว': 'Auto-start queue when jobs are added',
    'สรุปทุกออเดอร์ที่เคยสั่งสร้าง — สินค้าอะไร มีข้อความในวิดีโอหรือไม่ ใช้เวลาสร้างเท่าไหร่': 'Summary of all generated orders, text overlay mode, and build duration.',
    'ทั้งหมด': 'All',
    'สำเร็จ': 'Done',
    'ล้มเหลว': 'Failed',
    'ยกเลิก': 'Cancelled',
    'ลบเฉพาะคอลัมน์ (ไม่มีลบทั้งหมด):': 'Clear by status:',
    'ลบงานที่สำเร็จ': 'Clear Done',
    'ลบงานที่ล้มเหลว': 'Clear Failed',
    'ลบงานที่ยกเลิก': 'Clear Cancelled',
    'ทั่วไป': 'General',
    'ตามล่าสุด': 'Latest',
    'คัดลอก': 'Copy',
    'ล้าง log': 'Clear Log',
    'วิดีโอ': 'Video',
    'คิว & ผลงาน': 'Queue & Results',
  };
  const PH = {
    'เช่น ครีมกันแดด, หูฟังบลูทูธ': 'e.g. sunscreen, bluetooth earbuds',
    'อยากให้เน้นอะไรเป็นพิเศษ…': 'Anything to emphasize…',
    'กรองข้อความ…': 'Filter logs…',
  };
  const origT = new WeakMap();
  const origP = new WeakMap();
  let lang = localStorage.getItem(STORAGE_KEY) === 'th' ? 'th' : 'en';
  let applying = false;

  function translateTree(root) {
    applying = true;
    try {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = w.nextNode())) {
        const tag = n.parentElement?.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA') continue;
        if (!origT.has(n)) origT.set(n, n.nodeValue);
        const raw = origT.get(n);
        const tr = raw.trim();
        if (tr && lang === 'en' && DICT[tr]) n.nodeValue = raw.replace(tr, DICT[tr]);
        else if (lang === 'th') n.nodeValue = raw;
      }
      root.querySelectorAll('input[placeholder], textarea[placeholder]').forEach((el) => {
        if (!origP.has(el)) origP.set(el, el.getAttribute('placeholder') || '');
        const raw = origP.get(el);
        el.setAttribute('placeholder', lang === 'en' && PH[raw] ? PH[raw] : raw);
      });
    } finally {
      applying = false;
    }
  }

  function applyLang(next) {
    lang = next === 'th' ? 'th' : 'en';
    localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.lang = lang;
    translateTree(document.body);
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
    new MutationObserver(() => {
      if (!applying && lang === 'en') translateTree(document.body);
    }).observe(document.body, { childList: true, subtree: true });
  });
})();
