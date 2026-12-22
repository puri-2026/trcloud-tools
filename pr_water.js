(async () => {
  const APPROVAL_PATH = 'PRWH STOCK';
  const DEFAULT_DEPT = 'TKQC';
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
  const csvText = await new Promise(res => {
    const b = document.createElement('button');
    b.textContent = '📂 เลือกไฟล์ CSV';
    b.style.cssText = 'position:fixed;top:20px;left:50%;transform:translateX(-50%);z-index:999999;padding:16px 28px;font-size:20px;background:#e33;color:#fff;border:0;border-radius:8px';
    b.onclick = () => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = '.csv,.txt';
      i.onchange = () => i.files[0].text().then(t => { b.remove(); res(t); });
      i.click();
    };
    document.body.appendChild(b);
  });
  const [head, ...data] = parseCSV(csvText);
  const H = head.map(h => h.trim().toLowerCase());
  const gm = new Map(); const badDates = [];
  data.forEach((r, ri) => {
    const o = {}; H.forEach((h, i) => o[h] = (r[i] || '').trim());
    if (!(o.supplier && o.code)) return;
    const dept = o.dept || DEFAULT_DEPT;
    const date = normDate(o.date);
    if (date === null) { badDates.push('แถว ' + (ri + 2) + ': ' + o.date); return; }
    const k = [dept, o.supplier, o.note, date].join('|');
    if (!gm.has(k)) gm.set(k, { dept: dept, supplier: o.supplier, note: o.note, date: date, items: [], rows: [] });
    gm.get(k).items.push({ code: o.code, qty: o.qty }); gm.get(k).rows.push(ri + 2);
  });
  if (badDates.length) { alert('วันที่ในไฟล์ไม่ถูกรูปแบบ (ใช้ วว/ดด/ปปปป เช่น 22/12/2026)\n' + badDates.join('\n')); return; }
  const JOBS = [...gm.values()];
  console.log('พบ', JOBS.length, 'ใบ', JOBS);
  if (!JOBS.length) { alert('ไม่พบข้อมูลใน CSV (เช็คหัวคอลัมน์: project,supplier,note,code,qty)'); return; }
  const ans = (prompt('พบ ' + JOBS.length + ' ใบ\nเริ่มจากบรรทัดที่เท่าไหร่ (ว่าง = 1)\nถ้าบรรทัดนั้นสร้าง PR ไปแล้วค้างสถานะ New ให้ใส่ r ต่อท้าย เช่น 1r\nถ้าค้างหลายใบติดกัน ใส่ r ตามด้วยจำนวนใบ เช่น 1r3', '1') || '1').trim();
  const mm = ans.match(/^(\d+)\s*(r(\d*))?$/i);
  if (!mm) { alert('รูปแบบไม่ถูกต้อง'); return; }
  const START_AT = Math.max(1, parseInt(mm[1], 10));
  const RESUME_N = mm[2] ? (parseInt(mm[3], 10) || 1) : 0;

  const bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:100000;background:#222;color:#fff;font:14px sans-serif;padding:8px 12px;border-radius:8px;box-shadow:0 2px 10px #0008;display:flex;gap:10px;align-items:center;max-width:70vw';
  const msg = document.createElement('span');
  const eye = document.createElement('button');
  eye.textContent = '👁 ดู';
  eye.style.cssText = 'cursor:pointer;border:0;border-radius:6px;padding:4px 10px';
  bar.appendChild(msg); bar.appendChild(eye);
  document.body.appendChild(bar);
  const fr = document.createElement('iframe');
  document.body.appendChild(fr);
  const SC = Math.min(1, (innerWidth - 10) / 1500);
  let shown = false;
  function show(on) {
    shown = on;
    fr.style.cssText = on
      ? 'position:fixed;top:0;left:0;width:1500px;height:' + Math.floor(innerHeight / SC) + 'px;transform-origin:0 0;transform:scale(' + SC + ');z-index:99999;background:#fff;border:3px solid #e33;box-shadow:0 0 30px #000'
      : 'position:fixed;top:0;left:-20000px;width:1500px;height:900px;border:0';
    eye.textContent = on ? '🙈 ซ่อน' : '👁 ดู';
  }
  eye.onclick = () => show(!shown);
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
    await typeAndPick(d, sup, job.supplier, true);
    await waitFor(() => fields().some(e => e.tagName === 'TEXTAREA' && !/หมายเหตุ/.test(e.placeholder || '') && (e.value || '').length > 8), 8000, 'เลือกคู่ค้าแล้วแต่ที่อยู่ไม่ขึ้น (อาจเลือกผิดหรือไม่ติด)');
    await sleep(1500);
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
    setVal(noteBox, job.note);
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

  async function sendAndApprove(job) {
    step = 'เปิดรายการ PR';
    await go(BASE + 'pr.php');
    const d = D();
    const caretOf = r => r.querySelector('.dropdown-toggle,[data-toggle="dropdown"],[data-bs-toggle="dropdown"]')
      || [...r.querySelectorAll('button,a')].filter(e => vis(e) && !(e.textContent || '').trim()).pop();
    const mine = r => (!emp || r.textContent.toLowerCase().includes(emp.toLowerCase())) && r.textContent.includes(job.dept);
    const rowsNew = () => [...d.querySelectorAll('tr')].filter(r => vis(r) && !r.querySelector('tr') && /\bNew\b/.test(r.textContent));
    await waitFor(() => rowsNew().length, 15000, 'ไม่เจอแถว PR สถานะ New');
    const rowEl = rowsNew().find(r => mine(r) && caretOf(r));
    if (!rowEl) throw new Error('ไม่เจอแถว New ของเราที่มีปุ่มเมนู ▼ | โครงสร้างแถวแรก: ' + rowsNew()[0].innerHTML.replace(/\s+/g, ' ').slice(-500));
    const docNo = (rowEl.textContent.match(/PR[A-Z]{1,4}\d{6,}/) || [''])[0];
    curDoc = docNo;
    step = 'เปลี่ยนสถานะเป็น Sent';
    click(caretOf(rowEl)); await sleep(500);
    click(await waitFor(() => byText(d, 'เปลี่ยนสถานะ', 'a,li,span'), 5000, 'ไม่เจอเมนูเปลี่ยนสถานะ'));
    const lab = await waitFor(() => byText(d, 'เปลี่ยนสถานะเป็น', 'div,span,label,p,h4,h5,td'), 8000, 'ไม่เจอหน้าต่างเปลี่ยนสถานะ');
    let box = lab; while (box && !box.querySelector('select')) box = box.parentElement;
    if (!box) throw new Error('ไม่เจอ dropdown ในหน้าต่างเปลี่ยนสถานะ');
    const sel = box.querySelector('select');
    const opt = [...sel.options].find(o => o.text.trim() === 'Sent');
    if (!opt) throw new Error('ไม่มีตัวเลือก Sent');
    setVal(sel, opt.value);
    await sleep(400);
    if (sel.options[sel.selectedIndex].text.trim() !== 'Sent') throw new Error('เลือก Sent ไม่ติด');
    clickBtn(sel, 'เปลี่ยนสถานะ', 'เป็น');
    await sleep(2500);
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

  const results = [];
  const p2 = x => String(x).padStart(2, '0');
  function saveLog(note) {
    const ok = results.filter(x => x.ok).length;
    const L = ['PR Water log  ' + new Date().toLocaleString('en-GB'), 'ทั้งหมด ' + JOBS.length + ' ใบ | ทำแล้ว ' + results.length + ' | สำเร็จ ' + ok + ' | ไม่สำเร็จ ' + (results.length - ok)];
    if (note) L.push(note);
    L.push('------------------------------------------');
    results.forEach(x => {
      const j = x.job;
      const info = 'แผนก ' + j.dept + ' | คู่ค้า ' + j.supplier + ' | วันที่ ' + (j.date || '-') + ' | ' + j.items.map(t => t.code + ' x' + t.qty).join(', ') + ' | CSV แถว ' + j.rows.join(',');
      if (x.ok) L.push('[' + x.i + '/' + JOBS.length + '] OK     ' + (x.doc || '-') + ' | ' + info);
      else L.push('[' + x.i + '/' + JOBS.length + '] FAIL   ขั้น: ' + x.step + ' | สาเหตุ: ' + x.err + (x.url ? ' | หน้า: ' + x.url : '') + (x.saved ? ' | PR ถูกสร้างแล้วค้างในระบบ ' + (x.doc || '') + ' (ตรวจ/ลบก่อนรันซ้ำ)' : ' | ยังไม่ได้สร้าง PR') + ' | ' + info);
    });
    const d0 = new Date();
    const blob = new Blob(['\uFEFF' + L.join('\r\n')], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'PR_Water_log_' + d0.getFullYear() + p2(d0.getMonth() + 1) + p2(d0.getDate()) + '_' + p2(d0.getHours()) + p2(d0.getMinutes()) + '.txt';
    document.body.appendChild(a); a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(a.href); }, 3000);
  }

  const MAX_CONSEC_FAIL = 5;
  let done = 0, consec = 0, aborted = false;
  for (let i = START_AT - 1; i < JOBS.length; i++) {
    const job = JOBS[i];
    msg.textContent = 'PR Water: ใบที่ ' + (i + 1) + ' / ' + JOBS.length + '  (' + job.dept + ' ' + (job.date || '') + ' ' + job.items.length + ' รายการ)  สำเร็จ ' + done + ' พลาด ' + (results.length - done);
    const rec = { i: i + 1, job: job, ok: false };
    try {
      if (i >= START_AT - 1 && i < START_AT - 1 + RESUME_N) { saved = true; curDoc = ''; } else await createPR(job);
      rec.doc = await sendAndApprove(job);
      rec.ok = true; done++; consec = 0;
      console.log('✅ ใบที่', i + 1, rec.doc);
    } catch (e) {
      rec.err = e.message; rec.step = step; rec.saved = saved; rec.doc = curDoc;
      try { rec.url = fr.contentWindow.location.pathname; } catch (x) {}
      consec++;
      console.error('❌ ใบที่', i + 1, step, e.message);
    }
    results.push(rec);
    if (consec >= MAX_CONSEC_FAIL) { aborted = true; break; }
  }
  const failed = results.filter(x => !x.ok);
  saveLog(aborted ? 'หยุดกลางทาง: พลาดติดกัน ' + MAX_CONSEC_FAIL + ' ใบ ควรตรวจสาเหตุก่อนรันต่อ' : '');
  fr.remove(); bar.remove();
  alert((aborted ? 'หยุดกลางทางเพราะพลาดติดกัน ' + MAX_CONSEC_FAIL + ' ใบ\n' : 'เสร็จ\n') +
    'สำเร็จ ' + done + ' ใบ | ไม่สำเร็จ ' + failed.length + ' ใบ' +
    (failed.length ? '\nใบที่พลาด: ' + failed.map(x => x.i).join(', ') : '') +
    '\n\nบันทึกไฟล์ log (PR_Water_log_....txt) ไว้ในโฟลเดอร์ Downloads แล้ว');
})();
