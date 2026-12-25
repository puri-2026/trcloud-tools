(() => {
  const APPROVAL_PATH = 'PRWH STOCK';
  const DEFAULT_DEPT = 'TKQC';
  const NOSUP_TEXT = 'หาค่าซัพไม่ได้';
  const BASE = location.origin + '/application/expense/';
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const vis = e => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
  async function waitFor(fn, t = 15000, msg = 'timeout') {
    const s = Date.now();
    while (Date.now() - s < t) { try { const v = fn(); if (v) return v; } catch (e) {} await sleep(250); }
    throw new Error(msg);
  }
  function byText(d, txt, sel = 'a,button,li,span,label,div,td') {
    const c = [...d.querySelectorAll(sel)].filter(e => vis(e) && (e.textContent || '').trim().includes(txt));
    return c.filter(e => !c.some(o => o !== e && e.contains(o)))[0];
  }
  function click(el) {
    el.scrollIntoView({ block: 'center' });
    ['mousedown', 'mouseup', 'click'].forEach(t =>
      el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: el.ownerDocument.defaultView })));
  }
  function btnIn(box, label, not) {
    const c = [...box.querySelectorAll('button,a,.btn,input[type=button],input[type=submit],[role=button]')]
      .filter(e => vis(e) && ((e.textContent || '') + ' ' + (e.value || '')).includes(label) && !(not && (e.textContent || '').includes(not)));
    return c.filter(e => !c.some(o => o !== e && e.contains(o)))[0];
  }
  function clickBtn(start, label, not) {
    let b = start;
    while (b) { const el = btnIn(b, label, not); if (el) { click(el); return; } b = b.parentElement; }
    throw new Error('ไม่เจอปุ่ม ' + label);
  }
  function setVal(el, v) {
    const w = el.ownerDocument.defaultView;
    const proto = el.tagName === 'TEXTAREA' ? w.HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT' ? w.HTMLSelectElement.prototype : w.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
    ['input', 'keyup', 'change'].forEach(t => el.dispatchEvent(new w.Event(t, { bubbles: true })));
  }
  async function typeAndPick(d, input, text, firstIfNoMatch) {
    if (!input) throw new Error('ไม่เจอช่องที่จะพิมพ์: ' + text);
    input.focus(); click(input); setVal(input, ''); setVal(input, text);
    const cands = () => {
      const ir = input.getBoundingClientRect();
      const c = [...d.querySelectorAll('.ui-menu-item,.select2-results__option,.dropdown-item,.tt-suggestion,li,a')]
        .filter(e => {
          if (!vis(e) || e === input || e.contains(input)) return false;
          const r = e.getBoundingClientRect();
          return r.top >= ir.bottom - 3 && r.top - ir.bottom < 700 && r.left < ir.right + 50 && r.right > ir.left - 50;
        });
      return c.filter(e => !c.some(o => o !== e && e.contains(o)));
    };
    let opt;
    try {
      const t0 = Date.now();
      const exact = e => { const t = (e.textContent || '').trim(); return t === text || t.startsWith(text + ':') || t.startsWith(text + ' ') || t.startsWith('[' + text + ']'); };
      opt = await waitFor(() => {
        const c = cands();
        const p = c.find(exact);
        if (p) return p;
        return Date.now() - t0 > 1500 ? c.find(e => (e.textContent || '').includes(text)) : null;
      }, firstIfNoMatch ? 5000 : 8000, 'ไม่เจอตัวเลือก: ' + text);
    } catch (e) {
      if (!firstIfNoMatch) throw e;
      opt = [...d.querySelectorAll('.ui-menu-item,.select2-results__option,.tt-suggestion')].find(vis);
      if (!opt) {
        const ir = input.getBoundingClientRect();
        opt = cands().filter(e => {
          const r = e.getBoundingClientRect();
          return r.top >= ir.bottom - 3 && r.top - ir.bottom < 150 && Math.abs(r.left - ir.left) < 400 && (e.textContent || '').trim().length > 3;
        }).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0];
      }
      if (!opt) throw new Error('ไม่มีตัวเลือกขึ้นเลยสำหรับ: ' + text);
    }
    click(opt); await sleep(600);
  }
  function normDate(v) {
    v = (v || '').trim(); if (!v) return '';
    let m = v.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/), dd, mo, yy;
    if (m) { dd = m[1]; mo = m[2]; yy = +m[3]; }
    else {
      m = v.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/);
      if (!m) return null;
      yy = +m[1]; mo = m[2]; dd = m[3];
    }
    if (yy > 2400) yy -= 543;
    if (+mo < 1 || +mo > 12 || +dd < 1 || +dd > 31) return null;
    return String(dd).padStart(2, '0') + '/' + String(mo).padStart(2, '0') + '/' + yy;
  }
  function parseCSV(t) {
    const rows = []; let r = [], c = '', q = false;
    t = t.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { r.push(c); c = ''; }
      else if (ch === '\n') { r.push(c); rows.push(r); r = []; c = ''; }
      else c += ch;
    }
    if (c || r.length) { r.push(c); rows.push(r); }
    return rows.filter(x => x.some(v => v.trim()));
  }

  /* ===== ล้างของเก่า ===== */
  ['prWaterPanel', 'prWaterFrame'].forEach(id => { const o = document.getElementById(id); if (o) o.remove(); });

  /* ===== ความจำ (กันทำซ้ำ) ===== */
  const MEM_KEY = 'PR_WATER_DONE';
  const memGet = () => { try { return JSON.parse(localStorage.getItem(MEM_KEY) || '{}'); } catch (e) { return {}; } };
  const memSet = o => { try { localStorage.setItem(MEM_KEY, JSON.stringify(o)); } catch (e) {} };
  const FAIL_KEY = 'PR_WATER_FAIL';
  const failGet = () => { try { return JSON.parse(localStorage.getItem(FAIL_KEY) || '{}'); } catch (e) { return {}; } };
  const failSet = o => { try { localStorage.setItem(FAIL_KEY, JSON.stringify(o)); } catch (e) {} };
  const jobKey = j => [j.dept, j.project || '', j.supplier, j.note, j.date, j.items.map(t => t.code + ':' + t.qty + ':' + (t.unit || '')).join(',')].join('|');

  /* ===== ฟอร์ม ===== */
  const mk = (tag, css, txt) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (txt) e.textContent = txt; return e; };
  const panel = mk('div', 'position:fixed;top:0;right:0;bottom:0;width:380px;box-sizing:border-box;z-index:100001;background:#d3d3d3;border-left:6px solid #d00;padding:10px 14px;font:14px sans-serif;color:#000;box-shadow:-2px 0 10px #0007;display:flex;flex-direction:column;overflow:hidden');
  panel.id = 'prWaterPanel';
  const fileIn = mk('input'); fileIn.type = 'file'; fileIn.accept = '.csv,.txt';
  const startIn = mk('input', 'width:50px'); startIn.type = 'number'; startIn.min = '1'; startIn.value = '1';
  const skipIn = mk('input', 'width:50px'); skipIn.type = 'number'; skipIn.min = '0'; skipIn.value = '0';
  const fileLine = mk('div', 'margin-top:4px', 'เลือกไฟล์ CSV: '); fileLine.appendChild(fileIn);
  const optLine = mk('div', 'margin-top:6px');
  optLine.append('เริ่มจากใบที่ ', startIn, '    ข้ามการสร้าง (PR ค้างสถานะ New อยู่แล้ว) ', skipIn, ' ใบ');
  const stopChk = mk('input'); stopChk.type = 'checkbox';
  const chkLine = mk('label', 'display:block;margin-top:6px;cursor:pointer'); chkLine.append(stopChk, ' หยุดเองถ้าพลาดติดกัน 5 ใบ (ปกติทำต่อทุกใบ)');
  const btn = t => mk('button', 'padding:3px 10px;cursor:pointer', t);
  const startBtn = btn('เริ่มทำทั้งหมด'), stopBtn = btn('หยุด'), clearBtn = btn('ล้างความจำ'), eyeBtn = btn('👁 ดูพรีวิว'), closeBtn = btn('✕ ปิด');
  const btnLine = mk('div', 'margin-top:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap');
  const memInfo = mk('span', 'margin-left:8px;color:#333');
  btnLine.append(startBtn, stopBtn, clearBtn, eyeBtn, closeBtn, memInfo);
  const statusEl = mk('div', 'margin-top:8px;font-weight:bold', 'พร้อมทำงาน');
  const listEl = mk('div', 'margin-top:8px;flex:1;min-height:60px;overflow:auto;background:#fff;border:1px solid #999;padding:4px 8px;font-size:12px;line-height:1.7');
  panel.append(mk('div', 'font-weight:bold;font-size:15px', 'สร้างใบขอซื้อ (PR) จากไฟล์ CSV'), fileLine, optLine, chkLine, btnLine, statusEl, listEl);
  document.body.appendChild(panel);
  const refreshMem = () => { memInfo.textContent = 'ความจำ: ผ่านแล้ว ' + Object.keys(memGet()).length + ' ใบ | ที่เคยติด ' + Object.keys(failGet()).length + ' ใบ'; };
  refreshMem();
  const setStatus = t => { statusEl.textContent = t; };

  /* ===== iframe ทำงานเบื้องหลัง ===== */
  const fr = document.createElement('iframe');
  fr.id = 'prWaterFrame';
  document.body.appendChild(fr);
  let shown = false;
  function show(on) {
    shown = on;
    const pw = panel.offsetWidth || 380;
    const SC = Math.min(1, (innerWidth - pw - 8) / 1500);
    fr.style.cssText = on
      ? 'position:fixed;top:0;left:0;width:1500px;height:' + Math.floor(innerHeight / SC) + 'px;transform-origin:0 0;transform:scale(' + SC + ');z-index:99999;background:#fff;border:3px solid #e33;box-sizing:border-box;box-shadow:0 0 30px #000'
      : 'position:fixed;top:0;left:-20000px;width:1500px;height:900px;border:0';
    eyeBtn.textContent = on ? '🙈 ซ่อนพรีวิว' : '👁 ดูพรีวิว';
  }
  eyeBtn.onclick = () => show(!shown);
  show(false);
  const hook = () => { try { fr.contentWindow.confirm = () => true; fr.contentWindow.alert = () => {}; } catch (e) {} };
  fr.addEventListener('load', hook);
  const D = () => fr.contentDocument;
  async function go(url) {
    try { fr.contentWindow.onbeforeunload = null; } catch (e) {}
    fr.src = url; await sleep(800);
    await waitFor(() => D() && D().readyState === 'complete' && D().body, 20000, 'โหลดหน้าไม่สำเร็จ');
    hook(); await sleep(800);
  }
  let step = '', saved = false, curDoc = '', emp = '';
  async function createPR(job) {
    step = 'เปิดฟอร์มใหม่'; saved = false; curDoc = '';
    await go(BASE + 'pr.php');
    click(await waitFor(() => byText(D(), 'เพิ่มรายการ', 'a,button'), 10000, 'ไม่เจอปุ่มเพิ่มรายการ'));
    await waitFor(() => fr.contentWindow.location.href.includes('manage-pr.php'), 15000, 'ไม่เข้าหน้า manage-pr');
    await sleep(2000); hook();
    let d = D();
    const getCat = () => {
      const l = byText(d, 'หมวดหมู่', 'div,span,label,td');
      let r = l; while (r && r.querySelectorAll('input').length < 3) r = r.parentElement;
      return r ? [...r.querySelectorAll('input')].filter(vis) : [];
    };
    let cat = getCat();
    emp = ((cat[0] && cat[0].value) || '').trim();
    const deptBox = cat.find(e => /แผนก/.test(e.placeholder || '')) || cat[1];
    if (!deptBox) throw new Error('ไม่เจอช่องแผนก');
    step = 'เลือกแผนก';
    await typeAndPick(d, deptBox, job.dept);
    /* เลือกแผนกแล้วหน้าอาจโหลดใหม่ ต้องดึง document ใหม่ก่อนทำต่อ */
    await sleep(2500);
    await waitFor(() => D() && D().readyState === 'complete' && D().body && D().body.textContent.includes('รหัสคู่ค้า'), 20000, 'หน้าไม่พร้อมหลังเลือกแผนก (หน้านี้: ' + (fr.contentWindow.location.pathname || '?') + ')');
    hook(); d = D(); await sleep(800);
    cat = getCat();
    if (!cat.some(e => (e.value || '').includes(job.dept))) throw new Error('แผนกไม่ติดหลังเลือก (' + job.dept + ')');
    const fields = () => [...d.querySelectorAll('input,textarea,[contenteditable="true"]')]
      .filter(e => vis(e) && !/^(hidden|checkbox|radio|button|submit|file)$/.test(e.type || ''));
    step = 'เลือกคู่ค้า';
    const fieldNear = label => {
      const l = byText(d, label, '*');
      if (!l) return null;
      let cb = l; while (cb && !fields().some(e => cb.contains(e))) cb = cb.parentElement;
      return cb && fields().find(e => cb.contains(e));
    };
    const sup = fieldNear('องค์กร') || fieldNear('รหัสคู่ค้า') || fields().find(e => /ใส่ชื่อเต็ม|ค้นหา/.test(e.placeholder || ''));
    if (!sup) throw new Error('ไม่เจอช่ององค์กร/รหัสคู่ค้า | ช่องที่เห็น: ' + fields().slice(0, 14).map(e => (e.name || e.id || '-') + '/' + (e.placeholder || '-') + '/' + (e.type || e.tagName)).join(' ; '));
    job.noSup = false;
    try {
      await typeAndPick(d, sup, job.supplier, true);
      await waitFor(() => fields().some(e => e.tagName === 'TEXTAREA' && !/หมายเหตุ/.test(e.placeholder || '') && (e.value || '').length > 8), 8000, 'เลือกคู่ค้าแล้วแต่ที่อยู่ไม่ขึ้น (อาจเลือกผิดหรือไม่ติด)');
      await sleep(1500);
    } catch (e) {
      /* หาองค์กรไม่ได้ -> ใส่ข้อความแทน แล้วทำขั้นต่อไป */
      job.noSup = true;
      sup.focus(); setVal(sup, ''); setVal(sup, NOSUP_TEXT);
      sup.dispatchEvent(new fr.contentWindow.Event('blur'));
      try { sup.blur(); } catch (x) {}
      await sleep(800);
    }
    step = 'ใส่สินค้า';
    for (let n = 0; n < job.items.length; n++) {
      const it = job.items[n];
      const getRows = () => [...d.querySelectorAll('tr')].filter(x => !x.querySelector('tr') && x.textContent.includes('L/N'));
      if (n > 0) {
        const before = getRows().length;
        click(await waitFor(() => byText(d, 'เพิ่มรายการ', 'button,a,div,span'), 5000, 'ไม่เจอปุ่มเพิ่มรายการสินค้า'));
        await waitFor(() => getRows().length > before, 8000, 'แถวสินค้าใหม่ไม่ขึ้น (รายการที่ ' + (n + 1) + ')');
        await sleep(500);
      }
      const r = await waitFor(() => getRows()[n], 8000, 'ไม่เจอแถวสินค้าที่ ' + (n + 1));
      const inputs = [await waitFor(() => [...r.querySelectorAll('input,select')].filter(e => vis(e) && e.type !== 'hidden')[0], 6000, 'ไม่เจอช่องรหัสสินค้า')];
      await typeAndPick(d, inputs[0], it.code);
      await sleep(800);
      const unitRe = /^\s*\d+[.,]?\d*\s*[^\d\s]/;
      const unitSels = () => [...r.querySelectorAll('select')].filter(e => vis(e) && e !== inputs[0] && e.options.length >= 2 && [...e.options].some(o => unitRe.test(o.text)));
      let us = null;
      try { us = await waitFor(() => unitSels()[0], it.unit ? 5000 : 2500, 'x'); } catch (e) { us = null; }
      if (us) {
        const ops = [...us.options];
        const want = it.unit ? ops.find(o => o.text.includes(it.unit))
          : (ops.find(o => /กล่อง/.test(o.text)) || ops.find(o => /หัว/.test(o.text)));
        if (it.unit && !want) throw new Error('ไม่เจอหน่วย "' + it.unit + '" (มีให้เลือก: ' + ops.map(o => o.text.trim()).join(' / ') + ')');
        if (want && us.selectedIndex !== want.index) {
          us.focus(); us.selectedIndex = want.index; setVal(us, want.value);
          try { const jq = fr.contentWindow.jQuery; if (jq) jq(us).val(want.value).trigger('change'); } catch (e) {}
          await sleep(600);
          if (us.options[us.selectedIndex].text.trim() !== want.text.trim()) throw new Error('เลือกหน่วยไม่ติด (ช่องแสดง ' + us.options[us.selectedIndex].text.trim() + ')');
        }
        if (want) it.unitUsed = want.text.trim();
      }
      const qty = [...r.querySelectorAll('input')].filter(e => vis(e) && e !== inputs[0])
        .find(e => /qty|amount|quan|จำนวน/i.test((e.name || '') + (e.id || '')))
        || [...r.querySelectorAll('input')].filter(e => vis(e) && e !== inputs[0] && /^[\d.,]*$/.test(e.value))[0];
      if (!qty) throw new Error('ไม่เจอช่องจำนวน');
      setVal(qty, String(it.qty)); qty.blur();
      await sleep(300);
    }
    step = 'ใส่หมายเหตุ/วันที่';
    const noteBox = [...d.querySelectorAll('textarea')].find(t => vis(t) && /หมายเหตุ/.test(t.placeholder || ''));
    if (!noteBox) throw new Error('ไม่เจอช่องหมายเหตุ (ไม่แตะช่องที่อยู่)');
    setVal(noteBox, job.noSup ? ((job.note ? job.note + ' | ' : '') + 'ซัพที่ระบุ: ' + job.supplier) : job.note);
    if (job.date) {
      const dl = byText(d, 'วันที่เอกสาร', 'div,span,label,td');
      let db = dl; while (db && !db.querySelector('input')) db = db.parentElement;
      const di = db && [...db.querySelectorAll('input')].find(e => vis(e) && e.type !== 'hidden');
      if (!di) throw new Error('ไม่เจอช่องวันที่เอกสาร');
      di.focus(); setVal(di, job.date); di.blur();
      await sleep(500);
      if (di.value !== job.date) throw new Error('ใส่วันที่ไม่ติด (ช่องแสดง ' + di.value + ' ต้องการ ' + job.date + ')');
    }
    step = 'บันทึก';
    click(byText(d, 'บันทึก', 'button,a'));
    await waitFor(() => /pr\.php(\?|$)/.test(fr.contentWindow.location.href) && !fr.contentWindow.location.href.includes('manage'),
      20000, 'บันทึกแล้วไม่กลับหน้า list (อาจมีช่องที่ยังไม่ครบ)');
    saved = true;
    await sleep(1500);
  }

  async function sendAndApprove(job, wantDoc) {
    step = 'เปิดรายการ PR';
    await go(BASE + 'pr.php');
    const d = D();
    const caretOf = r => r.querySelector('.dropdown-toggle,[data-toggle="dropdown"],[data-bs-toggle="dropdown"]')
      || [...r.querySelectorAll('button,a')].filter(e => vis(e) && !(e.textContent || '').trim()).pop();
    const mine = r => (!emp || r.textContent.toLowerCase().includes(emp.toLowerCase())) && r.textContent.includes(job.dept);
    const rowsNew = () => [...d.querySelectorAll('tr')].filter(r => vis(r) && !r.querySelector('tr') && /\bNew\b/.test(r.textContent));
    let rowEl = null, docNo = '', needStatus = true;
    if (wantDoc) {
      let rw;
      try {
        rw = await waitFor(() => [...d.querySelectorAll('tr')].find(r => vis(r) && !r.querySelector('tr') && r.textContent.includes(wantDoc)), 15000, 'x');
      } catch (e) { const er = new Error('ไม่เจอ PR เลขที่ ' + wantDoc + ' ในรายการ (อาจถูกลบแล้ว)'); er.gone = true; throw er; }
      docNo = wantDoc;
      if (/\bNew\b/.test(rw.textContent)) rowEl = rw;
      else if (/\bSent\b/.test(rw.textContent)) needStatus = false;
      else throw new Error('PR ' + wantDoc + ' สถานะไม่ใช่ New หรือ Sent');
    } else {
      await waitFor(() => rowsNew().length, 15000, 'ไม่เจอแถว PR สถานะ New');
      rowEl = rowsNew().find(r => mine(r) && caretOf(r));
      if (!rowEl) throw new Error('ไม่เจอแถว New ของเราที่มีปุ่มเมนู ▼ | โครงสร้างแถวแรก: ' + rowsNew()[0].innerHTML.replace(/\s+/g, ' ').slice(-500));
      docNo = (rowEl.textContent.match(/PR[A-Z]{1,4}\d{6,}/) || [''])[0];
    }
    curDoc = docNo;
    if (needStatus) {
    step = 'เปลี่ยนสถานะเป็น Sent';
    click(caretOf(rowEl)); await sleep(500);
    click(await waitFor(() => byText(d, 'เปลี่ยนสถานะ', 'a,li,span'), 5000, 'ไม่เจอเมนูเปลี่ยนสถานะ'));
    /* รอจนหน้าต่างเปลี่ยนสถานะโหลดตัวเลือกครบ (ตัวเลือกอาจมาทีหลังหน้าต่าง) */
    const hasSent = s => s && [...s.options].some(o => o.text.trim() === 'Sent');
    const sel = await waitFor(() => {
      const lab = byText(d, 'เปลี่ยนสถานะเป็น', 'div,span,label,p,h4,h5,td');
      let box = lab; while (box && !box.querySelector('select')) box = box.parentElement;
      const s = box && box.querySelector('select');
      if (hasSent(s)) return s;
      return [...d.querySelectorAll('.modal select,[role="dialog"] select')].find(x => vis(x) && hasSent(x));
    }, 12000, 'ไม่มีตัวเลือก Sent ในหน้าต่างเปลี่ยนสถานะ (หน้าต่างอาจยังโหลดไม่เสร็จ)');
    const opt = [...sel.options].find(o => o.text.trim() === 'Sent');
    sel.focus();
    sel.selectedIndex = opt.index;
    setVal(sel, opt.value);
    try { const jq = fr.contentWindow.jQuery; if (jq) jq(sel).val(opt.value).trigger('change'); } catch (e) {}
    await sleep(500);
    if (sel.options[sel.selectedIndex].text.trim() !== 'Sent') throw new Error('เลือก Sent ไม่ติด (ช่องแสดง ' + sel.options[sel.selectedIndex].text.trim() + ')');
    clickBtn(sel, 'เปลี่ยนสถานะ', 'เป็น');
    await sleep(2500);
    }
    step = 'เลือกเส้นทางอนุมัติ';
    await go(BASE + 'pr.php');
    const d2 = D();
    const row2 = await waitFor(() => [...d2.querySelectorAll('tr')].find(r => vis(r) && !r.querySelector('tr') && (docNo ? r.textContent.includes(docNo) : true) && /\bSent\b/.test(r.textContent)), 15000, 'สถานะยังไม่เป็น Sent');
    click(byText(row2, 'Select', 'a,button,span'));
    const sel2 = await waitFor(() => [...d2.querySelectorAll('select')].find(s => vis(s) && [...s.options].some(o => o.text.includes(APPROVAL_PATH))), 8000, 'ไม่เจอ approval path');
    setVal(sel2, [...sel2.options].find(o => o.text.includes(APPROVAL_PATH)).value);
    await sleep(500);
    clickBtn(sel2, 'Save');
    await sleep(2500);
    return docNo;
  }


  /* ===== log + ตัวทำงานหลัก ===== */
  let JOBS = [], results = [], stopFlag = false, running = false, jobState = [], jobDoc = [], jobErr = [], jobRetry = [], noSupList = [];
  function renderList() {
    listEl.textContent = '';
    JOBS.forEach((j, i) => {
      const ic = { run: '⏳', ok: '✅', skip: '⏭', fail: '❌' }[jobState[i]] || '▫️';
      const row = mk('div', jobState[i] === 'run' ? 'background:#fff3b0;font-weight:bold' : (jobState[i] === 'fail' ? 'color:#b00' : ''),
        (jobRetry[i] ? '🔁' : '') + ic + (j.noSup ? '⚠' : '') + ' ' + (i + 1) + '. ' + (j.project ? j.project + ' · ' : '') + j.supplier + ' · ' + j.items.length + ' รายการ' + (jobDoc[i] ? ' · ' + jobDoc[i] : '') + (jobState[i] === 'fail' && jobErr[i] ? '  — ' + jobErr[i] : ''));
      listEl.appendChild(row);
      if (jobState[i] === 'run' && row.scrollIntoView) row.scrollIntoView({ block: 'nearest' });
    });
  }
  const p2 = x => String(x).padStart(2, '0');
  function saveLog(note) {
    const okN = results.filter(x => x.ok && !x.skip).length, skN = results.filter(x => x.skip).length, failN = results.filter(x => !x.ok).length;
    const L = ['PR Water log  ' + new Date().toLocaleString('en-GB'), 'ทั้งหมด ' + JOBS.length + ' ใบ | ทำแล้ว ' + results.length + ' | สำเร็จ ' + okN + ' | ข้าม(เคยทำแล้ว) ' + skN + ' | ไม่สำเร็จ ' + failN];
    if (retryTotal) L.push('รันซ้ำใบที่เคยติด ' + retryTotal + ' ใบ → ผ่านแล้ว ' + retryPass + ' ใบ | ติดอีก ' + retryFailList.length + ' ใบ' + (retryFailList.length ? ' (' + retryFailList.join(', ') + ')' : ''));
    if (noSupList.length) L.push('⚠ หาค่าซัพไม่ได้ ' + noSupList.length + ' ใบ (ใส่ "' + NOSUP_TEXT + '" แทน): ' + noSupList.join(', '));
    if (note) L.push(note);
    L.push('------------------------------------------');
    const fails = results.filter(x => !x.ok);
    if (fails.length) {
      L.push('*** ใบที่ไม่สำเร็จ ' + fails.length + ' ใบ ***');
      fails.forEach(x => L.push('  - ใบที่ ' + x.i + ' | คู่ค้า: ' + x.job.supplier + (x.job.project ? ' (project ' + x.job.project + ')' : '') + ' | ขั้น: ' + x.step + ' | ' + x.err + (x.saved ? ' | ⚠ PR ถูกสร้างแล้วค้างในระบบ ' + (x.doc || '') : '')));
      L.push('------------------------------------------');
    }
    results.forEach(x => {
      const j = x.job;
      const info = 'แผนก ' + j.dept + (j.project ? ' | project ' + j.project : '') + ' | คู่ค้า ' + j.supplier + ' | วันที่ ' + (j.date || '-') + ' | ' + j.items.map(t => t.code + ' x' + t.qty + (t.unitUsed ? ' ' + t.unitUsed : (t.unit ? ' ' + t.unit : ''))).join(', ') + ' | CSV แถว ' + j.rows.join(',');
      const tag = '[' + x.i + '/' + JOBS.length + '] ' + (x.retry ? '[รันซ้ำ] ' : '') + (x.note ? '(' + x.note + ') ' : '');
      if (x.skip) L.push(tag + 'SKIP   เคยทำสำเร็จแล้ว ' + (x.doc || '') + ' | ' + info);
      else if (x.ok) L.push(tag + 'OK     ' + (x.doc || '-') + ' | ' + info + (x.warn ? ' | ⚠ ' + x.warn : ''));
      else L.push(tag + 'FAIL   คู่ค้า: ' + j.supplier + ' | ขั้น: ' + x.step + ' | สาเหตุ: ' + x.err + (x.url ? ' | หน้า: ' + x.url : '') + (x.saved ? ' | PR ถูกสร้างแล้วค้างในระบบ ' + (x.doc || '') + ' (ตรวจ/ลบก่อนรันซ้ำ)' : ' | ยังไม่ได้สร้าง PR') + ' | ' + info + (x.warn ? ' | ⚠ ' + x.warn : ''));
    });
    const d0 = new Date();
    const blob = new Blob(['\uFEFF' + L.join('\r\n')], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'PR_Water_log_' + d0.getFullYear() + p2(d0.getMonth() + 1) + p2(d0.getDate()) + '_' + p2(d0.getHours()) + p2(d0.getMinutes()) + '.txt';
    document.body.appendChild(a); a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(a.href); }, 3000);
  }

  let retryTotal = 0, retryPass = 0, retryFailList = [];
  async function run(csvText, START_AT, SKIP_N) {
    const [head, ...data] = parseCSV(csvText);
    if (!head) { alert('ไฟล์ว่าง'); return; }
    const H = head.map(h => h.trim().toLowerCase());
    const gm = new Map(); const badDates = [];
    data.forEach((r, ri) => {
      const o = {}; H.forEach((h, i) => o[h] = (r[i] || '').trim());
      if (!(o.supplier && o.code)) return;
      const dept = o.dept || DEFAULT_DEPT;
      const date = normDate(o.date);
      if (date === null) { badDates.push('แถว ' + (ri + 2) + ': ' + o.date); return; }
      const k = [dept, o.supplier, o.note, date, o.project || ''].join('|');
      if (!gm.has(k)) gm.set(k, { dept: dept, project: o.project || '', supplier: o.supplier, note: o.note, date: date, items: [], rows: [] });
      gm.get(k).items.push({ code: o.code, qty: o.qty, unit: o.unit || '' }); gm.get(k).rows.push(ri + 2);
    });
    if (badDates.length) { alert('วันที่ในไฟล์ไม่ถูกรูปแบบ (ใช้ วว/ดด/ปปปป เช่น 22/12/2026)\n' + badDates.join('\n')); return; }
    JOBS = [...gm.values()]; results = []; stopFlag = false; jobState = JOBS.map(() => ''); jobDoc = []; jobErr = []; jobRetry = []; noSupList = [];
    if (!JOBS.length) { alert('ไม่พบข้อมูลใน CSV (หัวคอลัมน์ต้องมี: supplier,note,code,qty,date)'); return; }
    renderList(); show(true);
    retryTotal = 0; retryPass = 0; retryFailList = [];
    const prevFail = failGet();
    const MAX_CONSEC_FAIL = 5;
    let done = 0, skipped = 0, consec = 0, aborted = '';
    for (let i = START_AT - 1; i < JOBS.length; i++) {
      if (stopFlag) { aborted = 'หยุดโดยผู้ใช้'; break; }
      const job = JOBS[i];
      const rec = { i: i + 1, job: job, ok: false };
      const key = jobKey(job);
      const pf = prevFail[key];
      if (pf) { rec.retry = true; retryTotal++; jobRetry[i] = true; }
      const mem = memGet();
      if (mem[key]) { rec.ok = true; rec.skip = true; rec.doc = mem[key] === '-' ? '' : mem[key]; results.push(rec); skipped++; jobState[i] = 'skip'; jobDoc[i] = rec.doc; renderList(); continue; }
      setStatus('ใบที่ ' + (i + 1) + ' / ' + JOBS.length + '  (' + job.dept + ' ' + (job.date || '') + ' ' + job.items.length + ' รายการ)   สำเร็จ ' + done + ' | พลาด ' + (results.filter(x => !x.ok).length) + ' | ข้าม ' + skipped);
      jobState[i] = 'run'; renderList();
      try {
        let resumeDoc = null;
        if (i >= START_AT - 1 && i < START_AT - 1 + SKIP_N) resumeDoc = '';
        else if (pf && pf.saved) resumeDoc = pf.doc || '';
        if (resumeDoc !== null) { saved = true; curDoc = resumeDoc; } else await createPR(job);
        try {
          rec.doc = await sendAndApprove(job, resumeDoc || '');
        } catch (e) {
          if (e.gone && resumeDoc) { rec.note = 'PR เดิม ' + resumeDoc + ' ไม่อยู่ในระบบแล้ว จึงสร้างใหม่'; await createPR(job); rec.doc = await sendAndApprove(job); }
          else throw e;
        }
        rec.ok = true; done++; consec = 0; jobState[i] = 'ok'; jobDoc[i] = rec.doc;
        const m2 = memGet(); m2[key] = rec.doc || '-'; memSet(m2);
        const f2 = failGet(); delete f2[key]; failSet(f2); refreshMem();
        if (rec.retry) retryPass++;
        console.log('✅ ใบที่', i + 1, rec.doc);
      } catch (e) {
        rec.err = e.message; rec.step = step; rec.saved = saved; rec.doc = curDoc;
        try { rec.url = fr.contentWindow.location.pathname; } catch (x) {}
        consec++; jobState[i] = 'fail'; jobDoc[i] = ''; jobErr[i] = step + ': ' + String(e.message).slice(0, 90);
        { const f3 = failGet(); f3[key] = { saved: saved, doc: curDoc, supplier: job.supplier, step: step, err: e.message }; failSet(f3); refreshMem(); }
        if (rec.retry) retryFailList.push(job.supplier);
        console.error('❌ ใบที่', i + 1, step, e.message);
      }
      if (job.noSup) { rec.warn = 'หาค่าซัพไม่ได้ จึงใส่ "' + NOSUP_TEXT + '" แทน (supplier ใน CSV: ' + job.supplier + ')'; noSupList.push(job.supplier); }
      results.push(rec); renderList();
      if (stopChk.checked && consec >= MAX_CONSEC_FAIL) { aborted = 'พลาดติดกัน ' + MAX_CONSEC_FAIL + ' ใบ ควรตรวจสาเหตุก่อนรันต่อ'; break; }
    }
    const failed = results.filter(x => !x.ok);
    if (!failed.length && !aborted) show(false);
    saveLog(aborted ? 'หยุดกลางทาง: ' + aborted : '');
    setStatus((aborted ? 'หยุดกลางทาง (' + aborted + ')  ' : 'เสร็จแล้ว  ') + 'สำเร็จ ' + done + ' | ข้าม ' + skipped + ' | ไม่สำเร็จ ' + failed.length + (noSupList.length ? '  |  หาซัพไม่ได้ ' + noSupList.length : '') + (retryTotal ? '  |  ใบที่เคยติด ' + retryTotal + ': ผ่าน ' + retryPass + ' ติดอีก ' + retryFailList.length : ''));
    alert((aborted ? 'หยุดกลางทาง: ' + aborted + '\n' : 'เสร็จ\n') +
      'สำเร็จ ' + done + ' ใบ | ข้าม(เคยทำแล้ว) ' + skipped + ' ใบ | ไม่สำเร็จ ' + failed.length + ' ใบ' +
      (noSupList.length ? '\n\n⚠ หาค่าซัพไม่ได้ ' + noSupList.length + ' ใบ (ใส่ "' + NOSUP_TEXT + '" แทนแล้วทำต่อ):\n  ' + noSupList.join('\n  ') : '') +
      (retryTotal ? '\n\nรันซ้ำใบที่เคยติด ' + retryTotal + ' ใบ: ผ่านแล้ว ' + retryPass + ' ใบ | ติดอีก ' + retryFailList.length + ' ใบ' : '') +
      (failed.length ? '\nใบที่พลาด:\n' + failed.map(x => '  ' + x.i + ' - ' + x.job.supplier).join('\n') : '') +
      '\n\nบันทึกไฟล์ log (PR_Water_log_....txt) ไว้ในโฟลเดอร์ Downloads แล้ว');
  }

  startBtn.onclick = async () => {
    if (running) return;
    const f = fileIn.files && fileIn.files[0];
    if (!f) { alert('เลือกไฟล์ CSV ก่อนนะคะ'); return; }
    running = true; startBtn.disabled = true; stopFlag = false;
    try {
      await run(await f.text(), Math.max(1, parseInt(startIn.value, 10) || 1), Math.max(0, parseInt(skipIn.value, 10) || 0));
    } catch (e) {
      console.error(e); setStatus('ผิดพลาด: ' + e.message); alert('ผิดพลาด: ' + e.message);
    }
    running = false; startBtn.disabled = false;
  };
  stopBtn.onclick = () => { stopFlag = true; if (running) setStatus('จะหยุดหลังทำใบนี้เสร็จ...'); };
  clearBtn.onclick = () => {
    if (running) { alert('กำลังทำงานอยู่ กดหยุดก่อนนะคะ'); return; }
    if (confirm('ล้างความจำทั้งหมด (ใบที่เคยผ่านและใบที่เคยติด)? ไฟล์เดิมจะทำซ้ำได้อีก')) { memSet({}); failSet({}); refreshMem(); }
  };
  closeBtn.onclick = () => { stopFlag = true; panel.remove(); fr.remove(); };
})();
