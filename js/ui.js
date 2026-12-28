/* 共用 UI 小工具 */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  function toast(msg, kind) {
    let box = $('#toast-box'); if (!box) { box = document.createElement('div'); box.id = 'toast-box'; document.body.appendChild(box); }
    const t = document.createElement('div'); t.className = 'toast ' + (kind || ''); t.textContent = msg; box.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 3200);
  }

  function openModal(html, opt) {
    closeModal(); opt = opt || {};
    const o = document.createElement('div'); o.className = 'modal-ov'; o.id = 'modal-ov';
    o.innerHTML = '<div class="modal ' + (opt.wide ? 'wide' : '') + '" role="dialog" aria-modal="true">' + html + '</div>';
    o.addEventListener('mousedown', e => { if (e.target === o) closeModal(); });
    document.body.appendChild(o); document.body.classList.add('no-scroll');
    const f = $('input,select,textarea,button.primary', o); if (f && opt.focus !== false) f.focus();
    return o;
  }
  function closeModal() { const o = $('#modal-ov'); if (o) o.remove(); document.body.classList.remove('no-scroll'); }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
  document.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeModal(); });

  function confirmBox(title, msg, okText, cb, danger) {
    const o = openModal('<h3>' + esc(title) + '</h3><p class="muted">' + msg + '</p><div class="modal-foot"><button class="btn" data-close>取消</button><button class="btn ' + (danger ? 'danger' : 'primary') + '" id="cf-ok">' + esc(okText || '確定') + '</button></div>');
    $('#cf-ok', o).addEventListener('click', () => { closeModal(); cb(); });
  }

  /* ---------- 匯出 Excel（.xlsx）：xlsx(檔名, [{ name, rows, widths, head }])，數字存成數字，其餘存成文字 ---------- */
  const enc = new TextEncoder();
  const CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = u => { let c = ~0; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
  function zip(files) {
    const parts = [], cen = []; let off = 0; const w16 = (a, v) => a.push(v & 255, (v >> 8) & 255), w32 = (a, v) => a.push(v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255);
    files.forEach(([name, text]) => {
      const nm = enc.encode(name), d = enc.encode(text), n = d.length, crc = crc32(d), h = [], c = [];
      w32(h, 0x04034b50); [20, 0x0800, 0, 0, 0x21].forEach(v => w16(h, v)); [crc, n, n].forEach(v => w32(h, v)); w16(h, nm.length); w16(h, 0); parts.push(new Uint8Array(h), nm, d);
      w32(c, 0x02014b50); [20, 20, 0x0800, 0, 0, 0x21].forEach(v => w16(c, v)); [crc, n, n].forEach(v => w32(c, v)); [nm.length, 0, 0, 0, 0].forEach(v => w16(c, v)); w32(c, 0); w32(c, off); cen.push(new Uint8Array(c), nm); off += h.length + nm.length + n;
    });
    const cl = cen.reduce((a, b) => a + b.length, 0), e = []; w32(e, 0x06054b50); [0, 0, files.length, files.length].forEach(v => w16(e, v)); w32(e, cl); w32(e, off); w16(e, 0);
    return new Blob(parts.concat(cen, [new Uint8Array(e)]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function buildXlsx(sheets) {
    const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PR = 'http://schemas.openxmlformats.org/package/2006/relationships', CT = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    const x = v => String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const col = i => { let t = ''; for (i++; i; i = Math.floor((i - 1) / 26)) t = String.fromCharCode(65 + (i - 1) % 26) + t; return t; };
    const wide = v => Array.from(String(v == null ? '' : v)).reduce((a, ch) => a + (ch.charCodeAt(0) > 255 ? 2 : 1), 0);
    const files = [['[Content_Types].xml', H + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + CT + 'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + CT + 'styles+xml"/>' + sheets.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + CT + 'worksheet+xml"/>').join('') + '</Types>'],
      ['_rels/.rels', H + '<Relationships xmlns="' + PR + '"><Relationship Id="rId1" Type="' + R + '/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', H + '<workbook xmlns="' + M + '" xmlns:r="' + R + '"><sheets>' + sheets.map((s, i) => '<sheet name="' + x(s.name.replace(/[\\\/?*\[\]:]/g, '').slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', H + '<Relationships xmlns="' + PR + '">' + sheets.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + R + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '<Relationship Id="rId99" Type="' + R + '/styles" Target="styles.xml"/></Relationships>'],
      ['xl/styles.xml', H + '<styleSheet xmlns="' + M + '"><fonts count="2"><font><sz val="11"/><name val="Microsoft JhengHei"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Microsoft JhengHei"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF7A4FA3"/></patternFill></fill></fills><borders count="2"><border/><border><left style="thin"><color rgb="FFD0D5DD"/></left><right style="thin"><color rgb="FFD0D5DD"/></right><top style="thin"><color rgb="FFD0D5DD"/></top><bottom style="thin"><color rgb="FFD0D5DD"/></bottom></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf></cellXfs></styleSheet>']];
    sheets.forEach((s, si) => {
      const hr = s.head == null ? 0 : s.head; const n = Math.max(1, ...s.rows.map(r => r.length)); // head：標題列索引，-1 表示沒有
      const ws = Array.from({ length: n }, (_, i) => (s.widths && s.widths[i]) || Math.min(46, Math.max(9, ...s.rows.slice(Math.max(0, hr)).map(r => wide(r[i]) + 2))));
      files.push(['xl/worksheets/sheet' + (si + 1) + '.xml', H + '<worksheet xmlns="' + M + '">' + (hr >= 0 ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="' + (hr + 1) + '" topLeftCell="A' + (hr + 2) + '" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' : '') + '<cols>' + ws.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>').join('') + '</cols><sheetData>' + s.rows.map((r, ri) => '<row r="' + (ri + 1) + '">' + r.map((v, ci) => { const a = 'r="' + col(ci) + (ri + 1) + '" s="' + (ri === hr ? 1 : ri > hr && hr >= 0 ? 2 : 0) + '"'; return v == null || v === '' ? '<c ' + a + '/>' : typeof v === 'number' && isFinite(v) ? '<c ' + a + '><v>' + v + '</v></c>' : '<c ' + a + ' t="inlineStr"><is><t xml:space="preserve">' + x(v) + '</t></is></c>'; }).join('') + '</row>').join('') + '</sheetData></worksheet>']);
    });
    return zip(files);
  }
  function xlsx(name, sheets) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(buildXlsx(sheets)); a.download = name + '.xlsx'; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }

  /* ---------- 截圖模式：?shot=1 開、?shot=0 關，或按 Alt+S 切換；同一分頁內換頁會保留 ---------- */
  const SHOT = 'ntpc-proto-shot'; const qp = new URLSearchParams(location.search).get('shot');
  try { if (qp === '1') sessionStorage.setItem(SHOT, '1'); else if (qp === '0') sessionStorage.removeItem(SHOT); } catch (e) { /* ignore */ }
  let shotOn = qp === '1'; try { shotOn = sessionStorage.getItem(SHOT) === '1'; } catch (e) { /* ignore */ }
  const applyShot = () => { document.documentElement.classList.toggle('shot', shotOn); document.title = title(document.title); };
  const title = t => { const b = t.replace(/（Prototype）|｜Prototype 入口/g, ''); return shotOn ? b : /（Prototype）|Prototype/.test(t) ? t : b + '（Prototype）'; };
  function setShot(on) { shotOn = on; try { on ? sessionStorage.setItem(SHOT, '1') : sessionStorage.removeItem(SHOT); } catch (e) { /* ignore */ } applyShot(); if (!on) toast('已離開截圖模式', 'ok'); }
  document.addEventListener('keydown', e => { if (e.altKey && e.code === 'KeyS') { e.preventDefault(); setShot(!shotOn); } });
  document.addEventListener('click', e => { if (e.target.closest('[data-shot]')) { e.preventDefault(); setShot(!shotOn); } });
  applyShot();

  /* 示意 QR（非真實可掃描） */
  function qr(seed, size) {
    let h = 2166136261; for (const ch of String(seed)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) / 4294967296; };
    const N = 27, cell = size / N; let out = '<svg class="qr" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="簽到 QR Code（示意）"><rect width="100%" height="100%" fill="#fff"/>';
    const finder = (x, y) => (x < 8 && y < 8) || (x > N - 9 && y < 8) || (x < 8 && y > N - 9);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { if (finder(x, y)) continue; if (rnd() > 0.5) out += '<rect x="' + (x * cell).toFixed(1) + '" y="' + (y * cell).toFixed(1) + '" width="' + cell.toFixed(1) + '" height="' + cell.toFixed(1) + '" fill="#111"/>'; }
    [[0, 0], [N - 7, 0], [0, N - 7]].forEach(([x, y]) => { out += '<rect x="' + x * cell + '" y="' + y * cell + '" width="' + 7 * cell + '" height="' + 7 * cell + '" fill="#111"/><rect x="' + (x + 1) * cell + '" y="' + (y + 1) * cell + '" width="' + 5 * cell + '" height="' + 5 * cell + '" fill="#fff"/><rect x="' + (x + 2) * cell + '" y="' + (y + 2) * cell + '" width="' + 3 * cell + '" height="' + 3 * cell + '" fill="#111"/>'; });
    return out + '</svg>';
  }

  const bar = (v, max, cls) => '<div class="bar ' + (cls || '') + '"><i style="width:' + Math.max(0, Math.min(100, max ? v * 100 / max : 0)) + '%"></i></div>';
  const badge = (t, k) => '<span class="badge ' + (k || '') + '">' + esc(t) + '</span>';
  const statusKind = { '報名中': 'ok', '額滿候補': 'warn', '進行中': 'info', '尚未開放': 'gray', '報名截止': 'gray', '已結束': 'gray', '草稿': 'gray', '已下架': 'bad', '已錄取': 'ok', '待審核': 'warn', '待確認遞補': 'brand', '待機關審核': 'warn', '已退回': 'bad', '已發送': 'ok', '啟用': 'ok', '停用': 'gray', '候補': 'info', '取消': 'gray', '未錄取': 'gray', '退班': 'bad' };
  const stBadge = s => badge(s, statusKind[s] || 'gray');
  const opts = (arr, sel, all) => (all ? '<option value="">' + esc(all) + '</option>' : '') + arr.map(a => { const v = typeof a === 'object' ? a.v : a, t = typeof a === 'object' ? a.t : a; return '<option value="' + esc(v) + '"' + (String(v) === String(sel) ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('');
  const tbd = n => '<span class="tbd" title="會議紀錄「待確認」第 ' + n + ' 項，尚未定案">待確認 #' + n + '</span>';

  /* 問卷題目：前台填答與後台預覽共用；pre 為預先帶入的答案 */
  function surveyFields(pre) {
    pre = pre || {}; let sec = '';
    return Core.surveyQs().map(q => {
      const head = q.sec === sec ? '' : '<div class="sec-t">' + esc(sec = q.sec) + '</div>', n = 'q_' + q.k; const one = (type, v) => '<label><input type="' + type + '" name="' + esc(n) + '" value="' + esc(v) + '"' + (pre[q.k] === v ? ' checked' : '') + '>' + esc(v) + '</label>';
      const body = q.type === 'text' ? '<textarea name="' + esc(n) + '" aria-label="' + esc(q.t) + '" placeholder="歡迎提供意見' + (q.req ? '' : '（選填）') + '"></textarea>' : q.type === 'scale' ? '<div class="stars">' + Core.SCALE.map(([v, t]) => '<label><input type="radio" name="' + esc(n) + '" value="' + v + '">' + t + '</label>').join('') + '</div>' : '<div class="opts">' + q.opts.map(o => one(q.type === 'multi' ? 'checkbox' : 'radio', o)).join('') + '</div>';
      return head + '<div class="field" data-q="' + esc(q.k) + '"><label class="lbl' + (q.req ? ' req' : '') + '">' + esc(q.t) + (q.type === 'multi' ? '（可複選）' : '') + '</label>' + body + '</div>';
    }).join('');
  }

  /* 閒置自動登出：最後操作時間存在 localStorage，同一瀏覽器的分頁共用 */
  function idle(key, isOn, onOut) {
    const K = 'ntpc-proto-last-' + key, now = () => Date.now(), get = () => { try { return +localStorage.getItem(K) || 0; } catch (e) { return 0; } }, set = () => { try { localStorage.setItem(K, now()); } catch (e) { /* ignore */ } }; let wrote = 0, bar = null;
    const hide = () => { if (bar) { bar.remove(); bar = null; } };
    const check = () => {
      const on = isOn(); if (!on) { hide(); return; } const last = get(); if (!last) { set(); return; }
      const mins = Core.S.settings.idleMin, left = Math.ceil(mins * 60 - (now() - last) / 1000), warn = Math.min(60, mins * 30);
      if (left <= 0) { hide(); try { localStorage.removeItem(K); } catch (e) { /* ignore */ } closeModal(); onOut(mins); }
      else if (left <= warn) { if (!bar) { bar = document.createElement('div'); bar.className = 'idle-bar'; bar.setAttribute('role', 'alert'); bar.innerHTML = '<span></span><button type="button" class="btn sm">繼續使用</button>'; document.body.appendChild(bar); } bar.firstChild.textContent = '您已閒置一段時間，' + left + ' 秒後將自動登出。'; }
      else hide();
    };
    const touch = () => { if (now() - wrote < 1000 || !isOn()) return; const last = get(); if (last && now() - last > Core.S.settings.idleMin * 60000) { check(); return; } wrote = now(); set(); hide(); };
    ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'].forEach(e => document.addEventListener(e, touch, { passive: true, capture: true })); setInterval(check, 1000); check();
    return { start: () => { wrote = now(); set(); } };
  }

  const mark = '<svg class="mark" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="mg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7A4FA3"/><stop offset="1" stop-color="#B993DC"/></linearGradient></defs><circle cx="14" cy="9" r="4.2" fill="#7A4FA3"/><circle cx="34" cy="9" r="4.2" fill="#B993DC"/><path d="M5 16c10 2 14 10 19 22M14 16c8 4 11 11 14 22M43 16c-10 2-14 10-19 22M34 16c-8 4-11 11-14 22" stroke="url(#mg)" stroke-width="4.5" stroke-linecap="round" fill="none"/><circle cx="24" cy="30" r="3" fill="#7A4FA3"/></svg>';

  window.UI = { surveyFields, idle, esc, $, $$, toast, openModal, closeModal, confirmBox, xlsx, buildXlsx, title, shot: () => shotOn, qr, bar, badge, stBadge, opts, tbd, mark };
})();
