/* 共用資料與規則（前台、後台共用同一份示範資料，存在瀏覽器 localStorage） */
(function () {
  'use strict';
  const KEY = 'ntpc-proto-v3';
  try { ['ntpc-proto-v1', 'ntpc-proto-v2'].forEach(k => localStorage.removeItem(k)); } catch (e) { /* 舊版示範資料，格式不同 */ }
  const TODAY = '2027-04-21'; // 示範日期（週三）
  const DISTRICTS = ['板橋','三重','中和','永和','新莊','新店','土城','蘆洲','汐止','樹林','淡水','鶯歌','三峽','瑞芳','五股','泰山','林口','深坑','石碇','坪林','三芝','石門','八里','平溪','雙溪','貢寮','金山','萬里','烏來'];
  const CATS = ['有氧律動','肌力訓練','跑步健走','球類運動','瑜珈伸展','舞蹈','銀髮活力','親子運動'];
  const PROJECTS = [
    { id: 'P1', name: '116年運動熱區活動', short: '運動熱區' },
    { id: 'P2', name: '116年女性常態運動計畫', short: '女性常態' },
    { id: 'P3', name: '116年運動i臺灣課程', short: '運動i臺灣' }
  ];
  const VENDORS = [
    { id: 'V1', name: '飛躍運動企業社' }, { id: 'V2', name: '動感策略行銷公司' },
    { id: 'V3', name: '樂活體能協會' }, { id: 'V4', name: '里仁運動學院' },
    { id: 'V5', name: '青春律動工作室' }, { id: 'V6', name: '北岸體育推廣協會' }
  ];
  const VENDORS0 = VENDORS.map(v => Object.assign({}, v));
  const WK = ['日','一','二','三','四','五','六'];
  const ACTIVE = ['已錄取', '待審核', '待確認遞補', '候補'];
  const OCC = ['已錄取', '待審核', '待確認遞補']; // 視為已占用名額
  const HIDDEN = ['草稿', '待機關審核', '已退回', '已下架'];
  const PRIVACY_VER = '116 年第 1 版（2027-03-01 公布）';
  let actor = () => ({ op: '系統', role: '系統' });

  /* ---------- 工具 ---------- */
  const s2d = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const d2s = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const addDays = (s, n) => { const d = s2d(s); d.setDate(d.getDate() + n); return d2s(d); };
  const diffDays = (a, b) => Math.round((s2d(b) - s2d(a)) / 864e5);
  const fmtD = (s, y) => (y ? s.slice(0, 4) + '/' : '') + s.slice(5, 7) + '/' + s.slice(8, 10) + '(' + WK[s2d(s).getDay()] + ')';
  const ageAt = (birth, on) => { const b = s2d(birth), t = s2d(on); let a = t.getFullYear() - b.getFullYear(); if (t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate())) a--; return a; };
  const nowTime = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const nowStr = () => TODAY + ' ' + nowTime();
  const pct = (a, b) => b ? Math.round(a * 1000 / b) / 10 : 0;
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  const LMAP = { A:10,B:11,C:12,D:13,E:14,F:15,G:16,H:17,I:34,J:18,K:19,L:20,M:21,N:22,O:35,P:23,Q:24,R:25,S:26,T:27,U:28,V:29,W:32,X:30,Y:31,Z:33 };
  const idSum = (l, d8) => { const n = LMAP[l]; let s = Math.floor(n / 10) + (n % 10) * 9; for (let i = 0; i < 8; i++) s += (+d8[i]) * (8 - i); return s; };
  const makeId = (l, g, serial) => { const d8 = (g === 'M' ? '1' : '2') + serial; return l + d8 + ((10 - idSum(l, d8) % 10) % 10); };
  const validId = id => /^[A-Z][12]\d{8}$/.test(id) && (idSum(id[0], id.slice(1, 9)) + (+id[9])) % 10 === 0;
  // 居留證統一證號：新式（英文＋8/9＋8 碼）與舊式（2 碼英文＋8 碼）
  const validArc = id => {
    if (/^[A-Z][89]\d{8}$/.test(id)) return (idSum(id[0], id.slice(1, 9)) + (+id[9])) % 10 === 0;
    if (/^[A-Z][A-D]\d{8}$/.test(id)) return (idSum(id[0], (LMAP[id[1]] % 10) + id.slice(2, 9)) + (+id[9])) % 10 === 0;
    return false;
  };
  const makeArc = (l, g, serial) => { const d8 = (g === 'M' ? '8' : '9') + serial; return l + d8 + ((10 - idSum(l, d8) % 10) % 10); };
  const validAcct = id => validId(id) || validArc(id);
  const addHours = (str, h) => { const d = s2d(str.slice(0, 10)); d.setHours(+str.slice(11, 13) + (+h || 0), +str.slice(14, 16)); return d2s(d) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const maskId = id => id.slice(0, 3) + '****' + id.slice(-3);
  const maskPhone = p => p.slice(0, 4) + '-***-' + p.slice(-3);

  /* ---------- 示範資料 ---------- */
  const SPEC = [
    { id:'C01', proj:'P1', vendor:'V1', name:'肌力有氧班', cat:'肌力訓練', dist:'板橋', venue:'板橋區 ○○里活動中心', io:'室內', wd:[3,5], t0:'19:00', t1:'20:30', start:'2027-04-02', ns:24, kind:'長期帶狀', limit:true, cap:30, ro:'2027-03-01', rc:'2027-03-26', n:28, c:2, pool:'A', instr:'黃教練', survey:'any' },
    { id:'C02', proj:'P1', vendor:'V1', name:'戶外團跑班', cat:'跑步健走', dist:'林口', venue:'林口 ○○運動公園', io:'室外', wd:[2,5], t0:'19:30', t1:'21:00', start:'2027-04-02', ns:24, kind:'長期帶狀', limit:true, cap:25, ro:'2027-03-01', rc:'2027-03-26', waitEnd:'2027-05-07T17:00', n:25, w:3, c:1, pool:'A', instr:'周教練', survey:'last' },
    { id:'C03', proj:'P1', vendor:'V2', name:'MV 舞蹈班', cat:'舞蹈', dist:'泰山', venue:'泰山區 ○○里禮堂', io:'室內', wd:[6,0], t0:'10:00', t1:'11:30', start:'2027-04-03', ns:24, kind:'長期帶狀', limit:true, cap:35, ro:'2027-03-01', rc:'2027-03-26', n:33, c:1, pool:'A', instr:'Lily 老師', survey:'last' },
    { id:'C04', proj:'P1', vendor:'V2', name:'核心瑜珈班', cat:'瑜珈伸展', dist:'淡水', venue:'淡水區 ○○社區活動中心', io:'半室內', wd:[2,4], t0:'18:30', t1:'20:00', start:'2027-05-04', ns:24, kind:'長期帶狀', limit:true, cap:25, ro:'2027-03-15', rc:'2027-04-30', n:14, pool:'A', instr:'陳老師', survey:'last' },
    { id:'C05', proj:'P1', vendor:'V3', name:'晨間健走樂活班', cat:'跑步健走', dist:'三芝', venue:'三芝區 ○○里運動公園', io:'室外', wd:[1,3], t0:'09:00', t1:'10:30', start:'2027-05-03', ns:24, kind:'長期帶狀', limit:true, cap:25, ro:'2027-03-15', rc:'2027-04-28', n:9, pool:'A', instr:'吳教練', survey:'last' },
    { id:'C06', proj:'P1', vendor:'V3', name:'銀髮活力班', cat:'銀髮活力', dist:'石門', venue:'石門區 ○○里活動中心', io:'室內', wd:[2,4], t0:'09:30', t1:'11:00', start:'2027-05-04', ns:24, kind:'長期帶狀', limit:true, cap:25, ro:'2027-03-15', rc:'2027-04-30', n:18, pool:'B', instr:'吳教練', survey:'last' },
    { id:'C07', proj:'P2', vendor:'V4', name:'女性核心肌力班', cat:'肌力訓練', dist:'新店', venue:'新店區 ○○里活動中心', io:'室內', wd:[2,4], t0:'19:00', t1:'20:30', start:'2027-05-11', ns:24, kind:'長期帶狀', limit:true, cap:25, ro:'2027-03-15', rc:'2027-05-05', review:true, prio:5, n:17, p:4, pool:'A', fem:true, instr:'謝教練', survey:'last' },
    { id:'C08', proj:'P2', vendor:'V4', name:'女力慢跑班', cat:'跑步健走', dist:'三峽', venue:'三峽區 ○○體育館周邊', io:'室外', wd:[3,6], t0:'19:00', t1:'20:30', start:'2027-04-07', ns:24, kind:'長期帶狀', limit:true, cap:25, ro:'2027-03-01', rc:'2027-03-31', waitEnd:'2027-05-07T17:00', review:true, prio:5, n:25, w:3, c:1, pool:'A', fem:true, instr:'謝教練', survey:'last' },
    { id:'C09', proj:'P2', vendor:'V5', name:'女性瑜珈伸展班', cat:'瑜珈伸展', dist:'雙溪', venue:'雙溪區公所 禮堂', io:'室內', wd:[4,6], t0:'14:00', t1:'15:30', start:'2027-05-13', ns:24, kind:'長期帶狀', limit:true, cap:10, ro:'2027-03-15', rc:'2027-05-07', review:true, prio:3, n:4, p:2, pool:'A', fem:true, instr:'林老師', survey:'last' },
    { id:'C10', proj:'P2', vendor:'V5', name:'女性有氧舞蹈班', cat:'舞蹈', dist:'土城', venue:'土城區 ○○里活動中心', io:'室內', wd:[1,3], t0:'19:00', t1:'20:30', start:'2027-06-01', ns:24, kind:'長期帶狀', limit:true, cap:25, ro:'2027-05-01', rc:'2027-05-25', n:0, pool:'A', fem:true, instr:'林老師', survey:'last' },
    { id:'C11', proj:'P3', vendor:'V6', name:'樂齡體適能班', cat:'銀髮活力', dist:'坪林', venue:'坪林區 ○○里活動中心', io:'室內', wd:[2,5], t0:'09:00', t1:'10:30', start:'2027-05-04', ns:24, kind:'長期帶狀', limit:true, cap:10, ro:'2027-03-15', rc:'2027-04-30', n:6, pool:'B', instr:'張教練', survey:'last' },
    { id:'C12', proj:'P3', vendor:'V6', name:'親子趣味體能班', cat:'親子運動', dist:'蘆洲', venue:'蘆洲區 ○○國小體育館', io:'室內', wd:[6], t0:'10:00', t1:'11:30', start:'2027-05-08', ns:12, kind:'中期', limit:false, cap:20, ro:'2027-03-15', rc:'2027-04-15', n:11, pool:'A', instr:'張教練', survey:'last' },
    { id:'C13', proj:'P3', vendor:'V5', name:'飛盤體驗工作坊（單堂）', cat:'球類運動', dist:'板橋', venue:'板橋區 ○○公園', io:'室外', wd:[6], t0:'14:00', t1:'16:00', start:'2027-05-15', ns:1, kind:'短期', limit:false, cap:22, ro:'2027-04-01', rc:'2027-05-12', n:21, w:3, pool:'A', instr:'林老師', survey:'last' },
    { id:'C14', proj:'P3', vendor:'V3', name:'羽球入門班（4堂）', cat:'球類運動', dist:'中和', venue:'中和區 ○○運動中心', io:'室內', wd:[3], t0:'19:00', t1:'21:00', start:'2027-05-05', ns:4, kind:'短期', limit:false, cap:20, ro:'2027-04-01', rc:'2027-05-02', n:20, w:2, pool:'A', instr:'吳教練', survey:'last' },
    { id:'C15', proj:'P3', vendor:'V2', name:'戶外健走探索（單堂）', cat:'跑步健走', dist:'金山', venue:'金山區 老街周邊', io:'室外', wd:[0], t0:'08:00', t1:'10:00', start:'2027-04-25', ns:1, kind:'短期', limit:false, cap:50, ro:'2027-03-20', rc:'2027-04-23', n:31, pool:'A', instr:'Lily 老師', survey:'last' },
    { id:'C16', proj:'P1', vendor:'V1', name:'主題活動日：全民運動趣', cat:'有氧律動', dist:'新莊', venue:'新莊區 ○○體育場', io:'室外', wd:[6], t0:'13:00', t1:'16:00', start:'2027-05-22', ns:1, kind:'短期', limit:false, cap:80, ro:'2027-04-10', rc:'2027-05-18', n:35, pool:'A', instr:'黃教練', survey:'last' },
    { id:'C17', proj:'P3', vendor:'V6', name:'銀髮平衡訓練（4堂）', cat:'銀髮活力', dist:'永和', venue:'永和區 ○○國民運動中心', io:'室內', wd:[4], t0:'10:00', t1:'11:30', start:'2027-03-04', ns:4, kind:'短期', limit:false, cap:20, ro:'2027-02-01', rc:'2027-03-01', n:18, pool:'B', instr:'張教練', survey:'last' },
    { id:'C18', proj:'P1', vendor:'V4', name:'夜間有氧燃脂班（12堂）', cat:'有氧律動', dist:'三重', venue:'三重區 ○○里活動中心', io:'室內', wd:[2], t0:'19:30', t1:'21:00', start:'2027-05-11', ns:12, kind:'中期', limit:false, cap:30, ro:'2027-03-15', rc:'2027-05-07', n:12, pool:'A', instr:'謝教練', survey:'last' },
    { id:'C19', proj:'P1', vendor:'V2', name:'肌力雕塑班', cat:'肌力訓練', dist:'中和', venue:'中和區 ○○里活動中心', io:'室內', wd:[3,5], t0:'19:00', t1:'20:30', start:'2027-05-05', ns:24, kind:'長期帶狀', limit:true, cap:25, ro:'2027-03-15', rc:'2027-04-30', n:16, pool:'A', instr:'Lily 老師', survey:'last' },
    { id:'C20', proj:'P3', vendor:'V1', name:'太極養生班', cat:'銀髮活力', dist:'樹林', venue:'樹林區 ○○里活動中心', io:'室內', wd:[2,4], t0:'09:30', t1:'11:00', start:'2027-05-04', ns:24, kind:'長期帶狀', limit:true, cap:25, ro:'2027-03-15', rc:'2027-04-30', n:8, pool:'A', instr:'黃教練', survey:'last' },
    { id:'C21', proj:'P3', vendor:'V3', name:'匹克球體驗日（單堂）', cat:'球類運動', dist:'新莊', venue:'新莊區 ○○國小體育館', io:'室內', wd:[0], t0:'14:00', t1:'16:00', start:'2027-05-30', ns:1, cap:40, ro:'2027-05-01', rc:'2027-05-26', n:0, pool:'A', instr:'吳教練', survey:'last', pub:'review' },
    { id:'C22', proj:'P1', vendor:'V2', name:'週末有氧律動班', cat:'有氧律動', dist:'汐止', venue:'汐止區 ○○里活動中心', io:'室內', wd:[6,0], t0:'09:00', t1:'10:30', start:'2027-06-05', ns:24, cap:25, ro:'2027-05-10', rc:'2027-05-31', n:0, pool:'A', instr:'Lily 老師', survey:'last', pub:'returned', ret:'上課地點請補上完整場地名稱與雨備方案。' }
  ];

  const descOf = c => c.cat + '課程，由' + (VENDORS.find(v => v.id === c.vendor) || {}).name + '規劃執行。' +
    (c.ns >= 20 ? '連續 12 週、每週 2 堂，共 24 堂，每堂 1.5 小時；建議出席達 60% 以上，並於課程前後各完成一次體適能檢測。' : c.ns > 1 ? '連續 ' + c.ns + ' 堂的帶狀課程，循序漸進。' : '單堂體驗活動，歡迎各年齡層民眾參加。');

  function seedState() {
    const r = rng(20270421);
    const pickI = n => Math.floor(r() * n);
    const sur = ['陳','林','黃','張','李','王','吳','劉','蔡','楊','許','鄭','謝','郭','洪','曾','邱','廖','賴','徐'];
    const gF = ['美玲','淑芬','雅婷','怡君','惠雯','佩珊','秀英','麗華','玉蘭','靜怡','詩涵','婉婷','淑惠','寶珠','雅雯'];
    const gM = ['志明','建宏','家豪','俊傑','宗翰','文彬','國華','明德','柏翰','信宏','永昌','進財'];
    const letters = 'ABCDEFHJKLMNPQRSTUVXYZ';
    const members = [{ id:'M001', name:'陳美玲', gender:'F', birth:'1978-05-14', idno:makeId('A','F','2345678'), phone:'0900123456', email:'demo.member@example.com', district:'板橋', prefs:['有氧律動','肌力訓練'], regAt:'2027-03-02', pw:'Demo1234', idType:'身分證字號', consent:{ ver:PRIVACY_VER, at:'2027-03-02 09:18' } }];
    for (let i = 2; i <= 230; i++) {
      const senior = (i > 61 && i <= 91) || i > 190;
      const g = r() < (senior ? 0.62 : 0.72) ? 'F' : 'M';
      const y = senior ? 1938 + pickI(23) : 1963 + pickI(40);
      const birth = y + '-' + String(1 + pickI(12)).padStart(2, '0') + '-' + String(1 + pickI(28)).padStart(2, '0');
      let serial = ''; for (let k = 0; k < 7; k++) serial += pickI(10);
      members.push({ id:'M' + String(i).padStart(3, '0'), name: sur[pickI(sur.length)] + (g === 'F' ? gF : gM)[pickI(g === 'F' ? gF.length : gM.length)], gender:g, birth, idno:makeId(letters[pickI(letters.length)], g, serial), phone:'0900' + String(100000 + pickI(899999)), email:'user' + i + '@example.com', district:DISTRICTS[pickI(DISTRICTS.length)], prefs:[], regAt:'2027-03-0' + (1 + pickI(9)), pw:'Demo1234', idType:'身分證字號', consent:{ ver:PRIVACY_VER, at:'2027-03-0' + (1 + i % 9) + ' 1' + (i % 10) + ':05' } });
    }
    { const f = members[8]; f.name = '阮氏梅'; f.gender = 'F'; f.idType = '居留證統一證號'; f.idno = makeArc('F', 'F', '0012345'); }
    const courses = SPEC.map(s => Object.assign({ wcap: 10, review: false, prio: 0, fee: 0, prepost: true, pub: 'on', over: {}, desc: '', year: 116, confirmHrs: 24, expire: 'next', ret: '', waitEnd: addDays(s.start, -1) + 'T17:00', cancelEnd: addDays(s.start, -3) + 'T17:00' }, s, { desc: descOf(s), kind: s.ns > 1 ? '帶狀課程' : '單堂活動', limit: s.ns > 1, log: seedCourseLog(s) }));
    const enr = []; let eid = 1; const nLong = {}; // 示範資料也遵守每人每年最多 2 班
    courses.forEach((c, ci) => {
      const poolM = members.filter(m => (c.pool === 'B' ? ageAt(m.birth, TODAY) >= 65 : ageAt(m.birth, TODAY) < 65) && (!c.fem || m.gender === 'F') && m.id !== 'M001' && (!c.limit || (nLong[m.id] || 0) < 2));
      const total = (c.n || 0) + (c.p || 0) + (c.w || 0) + (c.c || 0);
      const list = []; for (let k = 0; k < total; k++) list.push(poolM[(ci * 7 + k) % poolM.length]);
      const seen = new Set(); const uniq = []; list.forEach(m => { if (!seen.has(m.id)) { seen.add(m.id); uniq.push(m); } });
      if (c.id === 'C01') { const i = uniq.findIndex(m => m.id === 'M001'); if (i < 0) uniq.unshift(members[0]); }
      if (c.limit) uniq.slice(0, total).forEach(m => { nLong[m.id] = (nLong[m.id] || 0) + 1; });
      let idx = 0;
      const push = (st, count) => { for (let k = 0; k < count && idx < uniq.length; k++, idx++) {
        const w = st === '候補'; enr.push({ id:'E' + String(eid++).padStart(4, '0'), courseId:c.id, memberId:uniq[idx].id, status:st, q: w ? k + 1 : 0, why:'', at: addDays(c.ro, w ? 11 + k : idx % 10) + ' ' + String(8 + (idx % 10)).padStart(2, '0') + ':' + String((idx * 7) % 60).padStart(2, '0'), prio:'一般', note:'', remark:'' }); } };
      push('已錄取', c.n || 0); push('待審核', c.p || 0); push('候補', c.w || 0); push('取消', c.c || 0);
    });
    // 候補確認示範：C13 前兩位逾期／放棄，輪到陳美玲（M001）
    const waitlog = [];
    {
      const used = new Set(enr.filter(e => e.courseId === 'C13').map(e => e.memberId)); const free = members.filter(m => m.id !== 'M001' && !used.has(m.id) && ageAt(m.birth, TODAY) < 65).slice(0, 2);
      enr.filter(e => e.courseId === 'C13' && e.status === '候補').forEach(e => { e.q += 3; });
      const add = (mid, q, at, st, why, off, due, res, resAt) => { const e = { id:'E' + String(eid++).padStart(4, '0'), courseId:'C13', memberId:mid, status:st, at, prio:'一般', note:'', remark:'', q, why, offerAt:off, offerDue:due }; enr.push(e); waitlog.push({ id:'WL' + (waitlog.length + 1), courseId:'C13', enrId:e.id, memberId:mid, q, at:off, due, result:res, resAt }); };
      add(free[0].id, 1, '2027-04-10 09:02', '取消', '逾期未確認', '2027-04-18 10:20', '2027-04-19 10:20', '逾期未確認', '2027-04-19 10:20');
      add(free[1].id, 2, '2027-04-10 10:15', '取消', '放棄遞補', '2027-04-19 10:20', '2027-04-20 10:20', '放棄遞補', '2027-04-20 08:41');
      add('M001', 3, '2027-04-10 11:30', '待確認遞補', '', '2027-04-21 08:41', '2027-04-22 08:41', '', '');
    }

    // 出缺席（進行中班級）
    const att = {};
    courses.filter(c => c.start < TODAY && sessionsOf(c).some(x => x.date <= TODAY)).forEach(c => {
      att[c.id] = {}; const adm = enr.filter(e => e.courseId === c.id && e.status === '已錄取');
      const rel = {}; adm.forEach(e => { rel[e.memberId] = 0.5 + r() * 0.48; });
      sessionsOf(c).forEach(s => { if (s.date > TODAY) return; att[c.id][s.n] = {};
        adm.forEach(e => { if (s.date === TODAY) return; const x = r();
          att[c.id][s.n][e.memberId] = x < rel[e.memberId] ? { s:'P', in:c.t0, out:c.t1, via:r() < 0.85 ? 'QR' : '紙本補登' } : x < rel[e.memberId] + 0.03 ? { s:'L' } : { s:'A' }; }); });
    });
    // 示範學員 M001 在 C01 前 5 堂：出席 4、缺席 1
    ['P','P','P','A','P'].forEach((v, i) => { att.C01[i + 1].M001 = v === 'P' ? { s:'P', in:'18:52', out:'20:31', via:'QR' } : { s:'A' }; });
    // 今日第 6 堂：已有部分學員先簽到
    const todayN = sessionsOf(courses[0]).find(x => x.date === TODAY).n;
    enr.filter(e => e.courseId === 'C01' && e.status === '已錄取' && e.memberId !== 'M001').slice(0, 9).forEach(e => { att.C01[todayN][e.memberId] = { s:'P', in:'18:5' + (r() * 9 | 0), out:null, via:'QR' }; });

    // 退班示範：C02 一位學員上課 3 次後退班，名額由候補遞補規則處理
    { const e = enr.find(x => x.courseId === 'C02' && x.status === '取消'); e.status = '退班'; e.why = '個人因素，自行提出'; e.dropAt = '2027-04-15 11:20'; e.at = '2027-03-02 09:12'; [[1, 'P'], [2, 'P'], [4, 'A']].forEach(([n, v]) => { att.C02[n][e.memberId] = v === 'P' ? { s:'P', in:'19:26', out:'21:02', via:'QR' } : { s:'A' }; }); }

    // 補登更正示範
    { const e = enr.filter(x => x.courseId === 'C01' && x.status === '已錄取')[3]; att.C01[4][e.memberId] = { s:'P', in:'19:00', out:'20:30', via:'紙本補登', hist:[{ at:'2027-04-15 10:12', by:'黃小姐', role:'課程廠商', from:'缺席', to:'出席', reason:'現場收訊不佳，依紙本簽到表補登', file:'0414_紙本簽到表.jpg' }] }; }
    { const c = courses.find(x => x.id === 'C02'); c.over[3] = { cancelled:true, note:'天候不佳（颱風／豪雨）' }; }

    // 體適能（歷史資料）
    const fit = []; let fid = 1;
    const adultV = (r2, base) => { const h = 150 + (r2() * 25 | 0), w = 45 + (r2() * 33 | 0); return base || { height:h, weight:+w.toFixed(1), bmi:+(w / ((h / 100) ** 2)).toFixed(1), whr:+(0.72 + r2() * 0.18).toFixed(2), situp:10 + (r2() * 20 | 0), sitreach:15 + (r2() * 30 | 0), stepIdx:+(40 + r2() * 30).toFixed(1) }; };
    const m1pre = { height:158, weight:61.4, bmi:24.6, whr:0.84, situp:16, sitreach:28, stepIdx:48.2 };
    const m1post = { height:158, weight:59.6, bmi:23.9, whr:0.82, situp:22, sitreach:34, stepIdx:55.7 };
    fit.push({ id:'F' + fid++, memberId:'M001', courseId:null, date:'2026-04-12', phase:'前測', kind:'一般', src:'歷史資料', v:m1pre, g:{ situp:2, sitreach:2, stepIdx:3 } });
    fit.push({ id:'F' + fid++, memberId:'M001', courseId:null, date:'2026-07-05', phase:'後測', kind:'一般', src:'歷史資料', v:m1post, g:{ situp:3, sitreach:3, stepIdx:4 } });
    members.filter(m => m.id !== 'M001').forEach((m, i) => {
      if (i % 3 !== 0) return;
      if (ageAt(m.birth, TODAY) >= 65) {
        const a = { chairStand:12 + (r() * 12 | 0), armCurl:12 + (r() * 12 | 0), stepInPlace:60 + (r() * 50 | 0), chairReach:+(5 + r() * 14).toFixed(1) };
        const b = { chairStand:a.chairStand + (r() * 7 | 0) - 1, armCurl:a.armCurl + (r() * 6 | 0) - 1, stepInPlace:a.stepInPlace + (r() * 14 | 0) - 2, chairReach:+(a.chairReach + r() * 4 - 0.5).toFixed(1) };
        fit.push({ id:'F' + fid++, memberId:m.id, courseId:null, date:'2026-04-10', phase:'前測', kind:'銀髮', src:'歷史資料', v:a, g:{} });
        fit.push({ id:'F' + fid++, memberId:m.id, courseId:null, date:'2026-07-01', phase:'後測', kind:'銀髮', src:'歷史資料', v:b, g:{} });
      } else {
        const a = adultV(r);
        const b = Object.assign({}, a, { situp:a.situp + (r() * 9 | 0) - 1, sitreach:a.sitreach + (r() * 8 | 0) - 1, stepIdx:+(a.stepIdx + r() * 10 - 1.5).toFixed(1) });
        fit.push({ id:'F' + fid++, memberId:m.id, courseId:null, date:'2026-04-12', phase:'前測', kind:'一般', src:'歷史資料', v:a, g:{} });
        fit.push({ id:'F' + fid++, memberId:m.id, courseId:null, date:'2026-07-05', phase:'後測', kind:'一般', src:'歷史資料', v:b, g:{} });
      }
    });

    // 115 年歷史資料對應的班級（供年度彙整）
    const H = [['板橋','V1'],['新莊','V2'],['淡水','V3'],['新店','V4'],['蘆洲','V6']];
    fit.forEach((f, i) => { const k = f.memberId === 'M001' ? 0 : (+f.memberId.slice(1)) % 5; f.h = { name:'115 年運動熱區 ' + H[k][0] + '班', dist:H[k][0], vendor:H[k][1] }; });
    // 116 年：部分班級已匯入前測；C17 已完成前後測（C01 保留給匯入示範）
    [['C02',1],['C03',1],['C08',1],['C17',2]].forEach(([cid, ph]) => { const c = courses.find(x => x.id === cid);
      enr.filter(e => e.courseId === cid && e.status === '已錄取').forEach((e, i) => { if (i % 8 === 7) return; const old = ageAt(members.find(m => m.id === e.memberId).birth, TODAY) >= 65;
        const a = old ? { chairStand:12 + (r() * 12 | 0), armCurl:12 + (r() * 12 | 0), stepInPlace:60 + (r() * 50 | 0), chairReach:+(5 + r() * 14).toFixed(1) } : adultV(r);
        const mk = (date, phase, v) => fit.push({ id:'F' + fid++, memberId:e.memberId, courseId:cid, date, phase, kind:old ? '銀髮' : '一般', src:'廠商匯入（' + VENDORS.find(x => x.id === c.vendor).name + '）', v, g:{} });
        mk(c.start, '前測', a); if (ph === 2) mk('2027-03-25', '後測', Object.fromEntries(Object.entries(a).map(([k, v]) => [k, +(v * (1.02 + r() * 0.12)).toFixed(1)]))); }); });

    // 滿意度問卷（已有班級的歷史填答）
    const surveys = []; const W = (opts, w) => { let x = r() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < opts.length; i++) { x -= w[i]; if (x <= 0) return opts[i]; } return opts[0]; };
    const idents = ['一般身分者','原住民族籍','新住民','上班族','家管/退休人員','其他'];
    const chans = ['新北運動聚點FB','新北體育局LINE','運動i臺灣網頁','主辦單位FB或官網','親友介紹','活動傳單、海報、電子看板','其他'];
    ['C01','C02','C03','C08','C17'].forEach(cid => {
      const adm = enr.filter(e => e.courseId === cid && e.status === '已錄取'); const need = Math.round(adm.length * (cid === 'C17' ? 0.82 : 0.58));
      adm.slice(0, need).forEach(e => { const m = members.find(x => x.id === e.memberId); if (m.id === 'M001') return;
        const base = () => W([5,4,3,2,1], [5,4,1,0.2,0.05]);
        surveys.push({ id:'S' + surveys.length, courseId:cid, memberId:m.id, at:'2027-04-1' + (r() * 9 | 0), gender:m.gender === 'F' ? '女' : '男', age:ageAt(m.birth, TODAY) >= 65 ? '65歲以上' : '23-64歲',
          ident:[W(idents, [10,1,1,4,5,1])], first:W(['是','不是'], [6,4]), other:W(['有','沒有'], [4,6]), channel:[W(chans, [4,5,3,2,6,3,1])],
          freq:W(['每週有固定參與','偶爾有','以前沒有運動習慣，因為本活動才開始嘗試'], [3,4,3]), conv:W(['便利','不便利'], [9,1]), aware:W(['有','沒有'], [8,2]), will:W(['有','沒有'], [9,1]),
          rate:{ 活動宣傳:base(), 活動時間:base(), 活動內容:base(), 活動師資:base(), 活動場地:base() }, text:r() < 0.12 ? W(['老師很用心，希望延長課程','場地停車不太方便','希望增加假日班','很喜歡，已邀鄰居一起參加'], [1,1,1,1]) : '' }); });
    });

    return {
      v: 3, me: null, loginFail: {}, faqs: seedFaqs(), menus: seedMenus(), surveyForm: seedSurveyForm(), members, courses, enr, att, fit, surveys, eidSeq: eid, fidSeq: fid, sidSeq: surveys.length,
      waitlog, messages: seedMessages(enr, members), logs: seedLogs(), accounts: seedAccounts(), perms: seedPerms(), vendors: VENDORS0.map(v => Object.assign({}, v)), help: [{ id:'H1', at:'2027-04-20 15:32', name:'林○華', contact:'help.demo@example.com', type:'證號格式無法通過', text:'舊式居留證號碼無法註冊，請協助。', st:'待處理' }],
      settings: { courseApproval: true, confirmHrs: 24, expire: 'next', qrBefore: 30, qrAfter: 30, qrRefresh: 30, cancelDays: 3, countReject: false, countCancel: false, countDrop: false, smsQuota: 2000, smsPrice: 1, smsAlert: 200, smsSeg1: 70, smsSegN: 67, loginMax: 5, lockMin: 15, idleMin: 30 },
      news: seedNews(), banners: seedBanners(), newsV: 2,
      reward: { attend:60, survey:true, improve:10 }, exports: []
    };
  }

  /* 角色權限：V 查閱、M 修改、E 匯出、A 核准 */
  const ROLES = { SUPER: '系統管理員', BUREAU: '局端承辦人', VENDOR: '課程廠商', CHECK: '點名人員' };
  const FUNCS = [['dashboard', '儀表板', 'V'], ['courses', '課程管理', 'VMA'], ['sessions', '場次、簽到與出缺席', 'VME'], ['roster', '報名名單與審核', 'VMEA'], ['fitness', '體適能匯入與彙整', 'VME'], ['reports', '成果與結案報表', 'VE'], ['survey', '滿意度統計', 'VE'], ['surveyform', '問卷設計', 'VM'], ['rewards', '獎勵名單', 'VE'], ['content', '前台內容（Banner、消息、選單、問答）', 'VM'], ['notices', '通知', 'VMA'], ['accounts', '帳號管理', 'VM'], ['perms', '權限表', 'VM'], ['logs', '操作日誌', 'VE'], ['settings', '系統設定', 'VM']];
  const seedPerms = () => ({
    SUPER: Object.fromEntries(FUNCS.map(f => [f[0], f[2]])),
    BUREAU: Object.assign(Object.fromEntries(FUNCS.map(f => [f[0], f[2]])), { accounts: 'V', perms: 'V' }),
    VENDOR: { dashboard:'V', courses:'VM', sessions:'VME', roster:'VMEA', fitness:'VME', reports:'VE', survey:'VE', surveyform:'', rewards:'V', content:'', notices:'VM', accounts:'', perms:'', logs:'', settings:'' },
    CHECK: Object.assign(Object.fromEntries(FUNCS.map(f => [f[0], ''])), { sessions: 'VM' })
  });
  const seedAccounts = () => [
    { id:'A1', acct:'sysadmin', name:'系統管理員', role:'SUPER', vendor:'', courses:[], email:'sysadmin@example.com', st:'啟用', last:'2027-04-21 08:30' },
    { id:'A2', acct:'bureau01', name:'王承辦', role:'BUREAU', vendor:'', courses:[], email:'bureau01@example.com', st:'啟用', last:'2027-04-21 09:02' },
    { id:'A3', acct:'bureau02', name:'李承辦', role:'BUREAU', vendor:'', courses:[], email:'bureau02@example.com', st:'停用', last:'2027-02-26 17:40' }
  ].concat(VENDORS0.map((v, i) => ({ id:'A' + (4 + i), acct:'vendor0' + (i + 1), name:['黃小姐','林先生','吳小姐','謝先生','許小姐','張先生'][i], role:'VENDOR', vendor:v.id, courses:[], email:'vendor0' + (i + 1) + '@example.com', st:'啟用', last:'2027-04-2' + (i % 2) + ' 1' + i + ':15' })), [
    { id:'A10', acct:'check01', name:'黃教練', role:'CHECK', vendor:'V1', courses:['C01', 'C02'], email:'check01@example.com', st:'啟用', last:'2027-04-16 18:48' },
    { id:'A11', acct:'check02', name:'謝教練', role:'CHECK', vendor:'V4', courses:['C08'], email:'check02@example.com', st:'啟用', last:'2027-04-17 18:52' }
  ]);
  function seedCourseLog(s) {
    const v = (VENDORS0.find(x => x.id === s.vendor) || {}).name; const d0 = addDays(s.ro, -14), d1 = addDays(s.ro, -10);
    const L = s.pub === 'review' ? [['2027-04-19 16:40', '建立課程（草稿）'], ['2027-04-20 09:15', '送機關審核']] : s.pub === 'returned' ? [['2027-04-16 11:20', '建立課程並送審'], ['2027-04-19 14:05', '退回：' + s.ret, 1]] : [[d0 + ' 10:20', '建立課程並送審'], [d1 + ' 14:30', '核准上架', 1]];
    if (s.id === 'C02') L.push(['2027-04-14 16:05', '名額：20 → 25'], ['2027-04-08 13:10', '第 3 堂停課：天候不佳（颱風／豪雨）']);
    return L.map(([at, what, b]) => ({ at, by: b ? '王承辦' : v, role: b ? '局端承辦人' : '課程廠商', what })).sort((a, b) => a.at.localeCompare(b.at));
  }
  function seedMessages(enr, members) {
    const ids = cid => enr.filter(e => e.courseId === cid && ['已錄取', '候補'].includes(e.status)).map(e => e.memberId); const c2 = ids('C02');
    return [
      { id:'N8', st:'已發送', auto:true, at:'2027-04-21 08:41', sentAt:'2027-04-21 08:41', title:'【候補遞補】飛盤體驗工作坊有名額，請確認是否參加', body:'您候補的「飛盤體驗工作坊（單堂）」已有名額。請於 2027-04-22 08:41 前至「會員中心 → 我的課表」確認參加或放棄；逾期將通知下一順位。', channels:['Email','簡訊'], audience:{ type:'member', memberId:'M001' }, by:'系統', sms:2, to:['M001'], fail:[] },
      { id:'N7', st:'待審核', at:'2027-04-21 08:55', title:'【課程異動】戶外團跑班 4/30 更換地點', body:'戶外團跑班 4/30（五）因場地維護，改至林口 ○○國小操場上課，時間不變。造成不便，敬請見諒。', channels:['Email','簡訊'], audience:{ type:'course', courseId:'C02' }, by:'飛躍運動企業社', owner:'V1', sms:28 },
      { id:'N6', st:'草稿', at:'2027-04-20 17:22', title:'【提醒】請攜帶瑜珈墊', body:'開課當天請自備瑜珈墊與飲水。', channels:['Email'], audience:{ type:'course', courseId:'C04' }, by:'動感策略行銷公司', owner:'V2', sms:0 },
      { id:'N5', st:'已退回', at:'2027-04-19 11:03', title:'【提醒】女力慢跑班集合地點', body:'請大家準時集合。', channels:['簡訊'], audience:{ type:'course', courseId:'C08' }, by:'里仁運動學院', owner:'V4', sms:28, reason:'請補上集合時間與確切地點後再送審。', reviewer:'王承辦', reviewAt:'2027-04-19 15:20' },
      { id:'N1', st:'已發送', at:'2027-04-14 15:40', sentAt:'2027-04-14 16:20', title:'【課程異動】戶外團跑班 4/16 改為室內場地', body:'因天氣預報有雨，4/16（五）戶外團跑班改至林口 ○○里活動中心室內上課，時間不變。', channels:['Email','簡訊'], audience:{ type:'course', courseId:'C02' }, by:'飛躍運動企業社', owner:'V1', sms:c2.length, reviewer:'王承辦', reviewAt:'2027-04-14 16:20', to:c2, fail:[{ mid:c2[4], ch:'Email', err:'信箱不存在，退信' }, { mid:c2[11], ch:'簡訊', err:'門號無法接收' }] },
      { id:'N4', st:'已發送', at:'2027-04-01 10:10', sentAt:'2027-04-01 11:30', title:'【上課提醒】MV 舞蹈班 4/3 開課', body:'MV 舞蹈班將於 4/3（六）10:00 在泰山區 ○○里禮堂開課，請提早 10 分鐘到場簽到。', channels:['簡訊'], audience:{ type:'course', courseId:'C03' }, by:'動感策略行銷公司', owner:'V2', sms:ids('C03').length, reviewer:'王承辦', reviewAt:'2027-04-01 11:30', to:ids('C03'), fail:[] },
      { id:'N3', st:'已發送', at:'2027-03-31 10:20', sentAt:'2027-03-31 14:00', title:'【上課提醒】肌力有氧班 4/2 開課', body:'肌力有氧班將於 4/2（五）19:00 在板橋區 ○○里活動中心開課，請提早 10 分鐘到場簽到。', channels:['簡訊'], audience:{ type:'course', courseId:'C01' }, by:'飛躍運動企業社', owner:'V1', sms:ids('C01').length, reviewer:'王承辦', reviewAt:'2027-03-31 14:00', to:ids('C01'), fail:[] },
      { id:'N2', st:'已發送', at:'2027-03-28 09:30', sentAt:'2027-03-28 10:05', title:'【開課通知】116 年運動課程 4/1 起陸續開課', body:'提醒您：開課前請確認個人資料中的手機與 Email 正確，並攜帶水壺與毛巾。上課時請以手機掃描現場 QR Code 簽到、簽退。', channels:['Email'], audience:{ type:'all' }, by:'局端承辦人', owner:'', sms:0, reviewer:'王承辦', reviewAt:'2027-03-28 10:05', to:members.map(m => m.id), fail:[] }
    ];
  }
  function seedLogs() {
    const R = [
      ['2027-04-21 09:05:12', '王承辦', '局端承辦人', '名單匯出', 'C07 女性核心肌力班 報名名單', '—', 'Excel，21 筆', '成功'],
      ['2027-04-21 08:41:03', '系統', '系統', '報名狀態變更', 'C13 飛盤體驗工作坊／陳○玲', '候補', '待確認遞補（期限 2027-04-22 08:41）', '成功'],
      ['2027-04-20 08:41:00', '民眾', '民眾', '報名狀態變更', 'C13 飛盤體驗工作坊', '待確認遞補', '取消（放棄遞補）', '成功'],
      ['2027-04-19 15:20:44', '王承辦', '局端承辦人', '通知審核', '【提醒】女力慢跑班集合地點', '待審核', '已退回', '成功'],
      ['2027-04-19 14:05:27', '王承辦', '局端承辦人', '課程異動', 'C22 週末有氧律動班', '待機關審核', '已退回', '成功'],
      ['2027-04-18 20:11:09', '林先生', '課程廠商', '名單匯出', 'C08 女力慢跑班 報名名單', '—', '非所屬班級', '拒絕（無權限）'],
      ['2027-04-15 10:12:36', '黃小姐', '課程廠商', '出席補登', 'C01 肌力有氧班 第 4 堂', '缺席', '出席（依紙本簽到表補登）', '成功'],
      ['2027-04-14 16:20:18', '王承辦', '局端承辦人', '通知審核', '【課程異動】戶外團跑班 4/16 改為室內場地', '待審核', '已發送', '成功'],
      ['2027-04-14 16:05:50', '黃小姐', '課程廠商', '課程異動', 'C02 戶外團跑班', '名額 20', '名額 25', '成功'],
      ['2027-04-08 13:10:22', '黃小姐', '課程廠商', '課程異動', 'C02 戶外團跑班 第 3 堂', '照常上課', '停課', '成功'],
      ['2027-04-02 09:30:41', '系統管理員', '系統管理員', '權限變更', '課程廠商／獎勵名單', '查閱、匯出', '查閱', '成功'],
      ['2027-02-26 17:45:02', '系統管理員', '系統管理員', '權限變更', '帳號 bureau02（李承辦）', '啟用', '停用（人員異動）', '成功']
    ];
    return R.map((x, i) => ({ id:'L' + (R.length - i), at:x[0], op:x[1], role:x[2], item:x[3], target:x[4], before:x[5], after:x[6], result:x[7] }));
  }


  /* ---------- 常見問題、選單、問卷（後台可維護） ---------- */
  const FAQ_CATS = ['會員與登入', '報名與候補', '上課與簽到', '體適能與獎勵'];
  function seedFaqs() {
    return [
      ['會員與登入', '一定要新北市民才能註冊嗎？', '不用。全民皆可註冊與報名，不限新北市民或戶籍，居住行政區可選「外縣市」。'],
      ['會員與登入', '沒有身分證字號，可以註冊嗎？', '可以。註冊時選擇「居留證統一證號」，新式與舊式號碼都能使用。'],
      ['會員與登入', '收不到驗證信怎麼辦？', '請先查看垃圾郵件匣，並確認 Email 是否正確。仍收不到時，可在註冊頁點選「申請人工協助」。'],
      ['會員與登入', '忘記密碼怎麼辦？', '在登入頁點選「忘記密碼」，系統會將驗證碼寄到您註冊的 Email，驗證後即可重設。'],
      ['報名與候補', '一個人可以報名幾班？', '帶狀課程（如 24 堂）每人每年最多 2 班，以班為單位；單堂活動不受此限。'],
      ['報名與候補', '額滿了還可以報名嗎？', '可以加入候補。有名額時，系統會依順位以 Email 與簡訊通知您，請在期限內到會員中心按「確認參加」；逾期會通知下一順位。'],
      ['報名與候補', '如何取消報名？', '請在取消期限前，到「會員中心 → 我的課表」取消。各課程的取消期限列在課程頁；超過期限請洽課程廠商辦理退班。'],
      ['上課與簽到', '上課如何簽到？', '登入後到「會員中心 → 簽到簽退」，掃描教室現場的 QR Code。上課與下課各掃一次。'],
      ['上課與簽到', '沒有手機可以簽到嗎？', '可以。請在現場的紙本簽到表簽名，由老師於後台補登。'],
      ['上課與簽到', '遇到颱風或大雨，課程會停課嗎？', '停課或改期會以 Email 或簡訊通知，並同步公告於最新消息。'],
      ['體適能與獎勵', '在哪裡看體適能檢測結果？', '課程廠商匯入後，您可在「會員中心 → 我的體適能」查看歷次結果與前後測比較。'],
      ['體適能與獎勵', '達成目標會有獎勵嗎？', '符合條件者由體育局彙整名單後發放，獎勵內容與條件以體育局公告為準。']
    ].map((x, i) => ({ id: 'Q' + (i + 1), cat: x[0], q: x[1], a: x[2], order: i + 1, on: true }));
  }
  const seedMenus = () => [['首頁', '#/'], ['找課程', '#/courses'], ['最新消息', '#/news'], ['常見問題', '#/faq']].map((x, i) => ({ id: 'MN' + (i + 1), name: x[0], link: x[1], blank: false, on: true, order: i + 1 }));
  const QSEC = ['基本資料', '活動滿意度', '回饋與建議'];
  const QTYPE = { single: '單選', multi: '多選', scale: '量表', text: '開放式意見' };
  const SCALE = [[5, '非常滿意'], [4, '滿意'], [3, '尚可'], [2, '不滿意'], [1, '非常不滿意']];
  function seedSurveyForm() {
    const b = '基本資料', q = [
      ['gender', b, 'single', '性別', ['男', '女', '不願透漏']], ['age', b, 'single', '年齡', ['12歲以下', '13-22歲', '23-64歲', '65歲以上']],
      ['ident', b, 'multi', '您的身分', ['一般身分者', '原住民族籍', '新住民', '上班族', '家管/退休人員', '其他']], ['first', b, 'single', '第一次參加本活動嗎？', ['是', '不是']],
      ['other', b, 'single', '今年還有參加其他運動 i 台灣活動或課程嗎？', ['有', '沒有']], ['channel', b, 'multi', '如何得知本活動', ['新北運動聚點FB', '新北體育局LINE', '運動i臺灣網頁', '主辦單位FB或官網', '親友介紹', '活動傳單、海報、電子看板', '其他']],
      ['freq', b, 'single', '平時參與運動課程的頻率', ['每週有固定參與', '偶爾有', '以前沒有運動習慣，因為本活動才開始嘗試']], ['conv', b, 'single', '活動地點是否便利（位於居住社區附近）', ['便利', '不便利']],
      ['aware', b, 'single', '透過本活動，是否增加您對居住社區或鄰里運動資源的認識？', ['有', '沒有']], ['will', b, 'single', '參加此活動對增加運動意願或養成運動習慣是否有幫助？', ['有', '沒有']]
    ].concat(['活動宣傳', '活動時間', '活動內容', '活動師資', '活動場地'].map(k => [k, '活動滿意度', 'scale', k, []]), [['text', '回饋與建議', 'text', '對本活動的回饋與建議', []]]);
    return { at: '2027-02-26 14:20', by: '王承辦', qs: q.map((x, i) => ({ id: 'SQ' + (i + 1), k: x[0], sec: x[1], type: x[2], t: x[3], opts: x[4], req: x[2] === 'scale', on: true, order: i + 1 })) };
  }

  const NEWS_TYPES = ['單一頁面', '資料夾', '連結', '單一相簿', '多則相簿', '單一連結下載'];
  const NEWS_TAGS = { '置頂': '#7A4FA3', '重要': '#B7791F', '活動': '#C2417C', '須知': '#0F7B55', '公告': '#1752C7' };
  const poster = (t, c1, c2) => 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="360" viewBox="0 0 800 360"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient></defs><rect width="800" height="360" fill="url(#g)"/><text x="48" y="190" font-size="44" font-weight="700" fill="#fff" font-family="Microsoft JhengHei,sans-serif">' + t + '</text><text x="48" y="240" font-size="22" fill="#fff" opacity=".85" font-family="Microsoft JhengHei,sans-serif">新北市政府體育局</text></svg>');
  function seedNews() {
    return [
      { id:'W5', at:'2027-03-01', tag:'置頂', title:'【公告】116 年度運動課程報名說明（請務必閱讀）', body:'歡迎報名 116 年度新北市常態運動課程！\n\n一、全民皆可報名，不限新北市民或戶籍，課程免費。\n二、帶狀課程（如 24 堂），每人每年最多報名 2 班（以班為單位）；單堂活動不受此限。\n三、上課請以手機掃描現場 QR Code 簽到、簽退。\n四、課程如有改期、停課，將以 Email 或簡訊通知。\n\n詳細內容請見附件。', imgs:[poster('116 年度運動課程報名說明', '#7A4FA3', '#B993DC')], files:[{ name:'116年度課程報名說明.pdf', size:'312 KB' }, { name:'報名流程圖.png', size:'180 KB' }] },
      { id:'W6', at:'2027-04-15', tag:'重要', title:'【重要】颱風或天候不佳時，課程異動通知方式', body:'遇颱風、豪雨或停班停課，課程是否照常將於上課前 2 小時以 Email／簡訊通知已報名學員，並同步公告於本網站。\n\n請民眾務必確認個人資料中的手機與 Email 正確。', imgs:[], files:[] },
      { id:'W7', at:'2027-04-10', tag:'活動', title:'【活動】主題活動日「全民運動趣」5/22 開放報名', body:'5 月 22 日（六）下午於新莊體育場舉辦主題活動日，邀請運動選手與地方名人與大家一起動起來，名額 80 人，額滿為止。', imgs:[poster('主題活動日｜全民運動趣', '#1752C7', '#3B74E8')], files:[] },
      { id:'W4', at:'2027-04-08', tag:'須知', title:'【須知】體適能前後測時程提醒', body:'每班前測請於第 1 堂課前後 7 日內完成；後測於最後一堂課前後 7 日內完成，前後測需間隔至少 12 週（78 天）。', imgs:[], files:[] },
      { id:'W3', at:'2027-03-20', tag:'須知', title:'【須知】簽到簽退與請假方式', body:'上課請以手機掃描現場 QR Code 簽到、簽退；無手機者可由老師以紙本簽到表補登。', imgs:[], files:[] },
      { id:'W2', at:'2027-03-10', tag:'須知', title:'【須知】帶狀課程報名限制說明', body:'帶狀課程（如 24 堂）每人每年最多報名 2 班（以班為單位），單堂活動不受此限。', imgs:[], files:[] },
      { id:'W1', at:'2027-03-01', tag:'公告', title:'【公告】116 年度運動課程 3/1 起開放報名', body:'本年度課程由多家運動課程廠商規劃執行，全民皆可報名，不限新北市民。', imgs:[], files:[] },
      { id:'W9', type:'資料夾', at:'2027-03-15', tag:'公告', title:'【下載】課程常用表單與文件', body:'以下文件可依需要個別下載。', files:[{ name:'紙本簽到表範本.pdf', size:'96 KB' }, { name:'體適能檢測說明.pdf', size:'420 KB' }, { name:'滿意度問卷（紙本版）.pdf', size:'158 KB' }] },
      { id:'W10', type:'連結', at:'2027-03-14', tag:'公告', title:'【連結】新北市政府體育局網站', body:'', url:'https://www.sports.ntpc.gov.tw/' },
      { id:'W11', type:'單一相簿', at:'2027-03-13', tag:'活動', title:'【相簿】銀髮平衡訓練開課日花絮', body:'3 月 4 日開課日的現場記錄。', imgs:[poster('暖身伸展', '#7A4FA3', '#B993DC'), poster('平衡練習', '#0F7B55', '#2BB58A'), poster('分組示範', '#1752C7', '#3B74E8'), poster('學員合影', '#A83E78', '#E08BB4')] },
      { id:'W12', type:'多則相簿', at:'2027-03-12', tag:'活動', title:'【相簿】115 年運動課程活動集錦', body:'依主題瀏覽去年的課程活動。', albums:[{ name:'戶外課程', imgs:[poster('河濱慢跑', '#0F7B55', '#2BB58A'), poster('晨間健走', '#1752C7', '#3B74E8')] }, { name:'室內課程', imgs:[poster('核心肌力', '#7A4FA3', '#B993DC'), poster('瑜珈伸展', '#A83E78', '#E08BB4'), poster('舞蹈課', '#2A2040', '#7A4FA3')] }, { name:'主題活動日', imgs:[poster('全民運動趣', '#1752C7', '#3B74E8')] }] },
      { id:'W13', type:'單一連結下載', at:'2027-03-11', tag:'公告', title:'【下載】116 年度課程總表', body:'', files:[{ name:'116年度課程總表.pdf', size:'540 KB' }] },
      { id:'W8', at:'2027-02-20', tag:'公告', title:'【公告】課程廠商教育訓練時程', body:'各課程廠商請於 2 月底前完成教育訓練並上架課程。', imgs:[], files:[] }
    ];
  }
  function seedBanners() {
    return [
      { id:'B1', title:'116 年度運動課程 開放報名中', sub:'全民皆可報名・不限新北市民・課程免費', img:'', bg:1, link:'#/courses', on:true, start:'', end:'', order:1, overlay:true },
      { id:'B2', title:'主題活動日｜全民運動趣', sub:'5/22（六）新莊體育場，邀請選手與地方名人一起動起來', img:'', bg:2, link:'#/course/C16', on:true, start:'', end:'', order:2, overlay:true },
      { id:'B3', title:'做體適能前後測，看見自己的進步', sub:'登入會員中心即可查看歷次檢測結果與獎勵目標', img:'', bg:3, link:'#/news/W4', on:true, start:'', end:'', order:3, overlay:true }
    ];
  }

  /* ---------- 狀態 ---------- */
  const S = {};
  const syncVendors = () => VENDORS.splice(0, VENDORS.length, ...S.vendors);
  const read = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); return o && o.v === 3 ? o : null; } catch (e) { return null; } };
  const load = () => { const o = read() || seedState(); Object.keys(S).forEach(k => delete S[k]); Object.assign(S, o); syncVendors(); };
  // 前台、後台同時開啟時，另一個分頁的異動即時同步
  window.addEventListener('storage', e => { if (e.key === KEY && e.newValue) { load(); window.dispatchEvent(new Event('core-sync')); } });
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } };
  const reset = () => { Object.keys(S).forEach(k => delete S[k]); Object.assign(S, seedState()); syncVendors(); save(); };

  /* ---------- 場次 / 狀態 ---------- */
  function sessionsOf(c) {
    const out = []; let d = c.start; let guard = 0;
    while (out.length < c.ns && guard++ < 800) {
      if (c.wd.includes(s2d(d).getDay())) {
        const n = out.length + 1; const o = (c.over && c.over[n]) || {};
        out.push({ n, date: o.date || d, base: d, t0: o.t0 || c.t0, t1: o.t1 || c.t1, venue: o.venue || c.venue, cancelled: !!o.cancelled, moved: !!(o.date || o.t0 || o.venue), note: o.note || '', io: c.io });
      }
      d = addDays(d, 1);
    }
    return out;
  }
  const enrOf = (cid, sts) => S.enr.filter(e => e.courseId === cid && (!sts || sts.includes(e.status)));
  const memberOf = id => S.members.find(m => m.id === id);
  const courseOf = id => S.courses.find(c => c.id === id);
  const projOf = id => PROJECTS.find(p => p.id === id) || PROJECTS[0];
  const vendorOf = id => VENDORS.find(v => v.id === id) || VENDORS[0];
  function view(c) {
    const ss = sessionsOf(c); const first = ss[0].date, last = ss[ss.length - 1].date;
    const adm = enrOf(c.id, ['已錄取']).length, pend = enrOf(c.id, ['待審核']).length, offer = enrOf(c.id, ['待確認遞補']).length, wait = enrOf(c.id, ['候補']).length;
    const occ = adm + pend + offer; let st;
    if (c.pub === 'draft') st = '草稿'; else if (c.pub === 'review') st = '待機關審核'; else if (c.pub === 'returned') st = '已退回'; else if (c.pub === 'off') st = '已下架';
    else if (TODAY > last) st = '已結束'; else if (TODAY >= first) st = '進行中';
    else if (TODAY < c.ro) st = '尚未開放'; else if (TODAY > c.rc) st = '報名截止';
    else if (occ >= c.cap || wait) st = '額滿候補'; else st = '報名中';
    return { c, ss, first, last, adm, pend, offer, wait, occ, left: Math.max(0, c.cap - occ), st, proj: projOf(c.proj), vendor: vendorOf(c.vendor) };
  }
  const views = () => S.courses.map(view);

  /* ---------- 報名規則 ---------- */
  // 未錄取、取消、退班是否計入每年 2 班，由系統設定決定；同一班只算一次
  const countSts = () => ACTIVE.concat(S.settings.countReject ? ['未錄取'] : [], S.settings.countCancel ? ['取消'] : [], S.settings.countDrop ? ['退班'] : []);
  const longCount = (mid, year, exceptCid) => { const K = countSts(); return new Set(S.enr.filter(e => e.memberId === mid && K.includes(e.status) && e.courseId !== exceptCid && (c => c && c.limit && c.start.slice(0, 4) === year)(courseOf(e.courseId))).map(e => e.courseId)).size; };
  // 取消期限：候補中可隨時退出，其餘過了期限前台不可自行取消
  const canCancel = e => { const c = courseOf(e.courseId); return e.status === '候補' || (['已錄取', '待審核'].includes(e.status) && (!c.cancelEnd || nowStr() <= c.cancelEnd.replace('T', ' '))); };
  function canEnroll(mid, cid) {
    const c = courseOf(cid), v = view(c);
    const mine = S.enr.find(e => e.memberId === mid && e.courseId === cid && ACTIVE.includes(e.status));
    if (mine) return { ok: false, code: 'dup', msg: '您已報名此課程（' + mine.status + '）', enr: mine };
    if (c.proj === 'P2' && (memberOf(mid) || {}).gender !== 'F') return { ok: false, code: 'gender', msg: '本計畫以女性民眾為服務對象' };
    if (!['報名中', '額滿候補'].includes(v.st)) return { ok: false, code: 'closed', msg: v.st === '尚未開放' ? '尚未開放報名（' + fmtD(c.ro) + ' 起）' : '目前無法報名（' + v.st + '）' };
    const used = c.limit ? longCount(mid, c.start.slice(0, 4), cid) : 0;
    if (c.limit && used >= 2) return { ok: false, code: 'limit', msg: '帶狀課程每人每年最多報名 2 班，您今年已報名 ' + used + ' 班', used };
    const mode = v.st === '額滿候補' ? 'wait' : c.review ? 'review' : 'admit';
    return { ok: true, mode, used, v };
  }
  function enroll(mid, cid, extra) {
    const chk = canEnroll(mid, cid); if (!chk.ok) return chk;
    const st = chk.mode === 'wait' ? '候補' : chk.mode === 'review' ? '待審核' : '已錄取';
    const e = { id: 'E' + String(S.eidSeq++).padStart(4, '0'), courseId: cid, memberId: mid, status: st, at: nowStr(), prio: (extra && extra.prio) || '一般', note: (extra && extra.note) || '', remark: '', why: '', q: st === '候補' ? nextQ(cid) : 0 };
    S.enr.push(e); save(); return { ok: true, enr: e, status: st };
  }
  /* ---------- 操作日誌（只增不改） ---------- */
  function log(item, target, before, after, result, who) {
    const a = who || actor(); const d = new Date();
    S.logs.unshift({ id: 'L' + (S.logs.length + 1), at: nowStr() + ':' + String(d.getSeconds()).padStart(2, '0'), op: a.op, role: a.role, item, target, before: before || '—', after: after || '—', result: result || '成功' }); save();
  }
  const maskName = n => n.length > 2 ? n[0] + '○' + n.slice(2) : n[0] + '○';
  function courseLog(c, what) { const a = actor(); c.log = c.log || []; c.log.push({ at: nowStr(), by: a.op, role: a.role, what }); }

  /* ---------- 通知：草稿 → 待審核 → 已發送／已退回；系統自動通知不需審核 ---------- */

  /* ---------- 簡訊額度：已用量由發送紀錄加總，兩邊一定對得起來 ---------- */
  const smsParts = n => n <= S.settings.smsSeg1 ? 1 : Math.ceil(n / S.settings.smsSegN);
  const smsPer = m => smsParts((m.title + m.body).length);
  const smsUsed = () => S.messages.filter(m => m.st === '已發送').reduce((a, m) => a + (m.sms || 0), 0);
  const smsLeft = () => S.settings.smsQuota - smsUsed();
  const byOrder = L => L.slice().sort((a, b) => a.order - b.order);
  const menus = () => byOrder(S.menus.filter(m => m.on));
  const surveyQs = all => S.surveyForm.qs.filter(q => all || q.on).sort((a, b) => QSEC.indexOf(a.sec) - QSEC.indexOf(b.sec) || a.order - b.order);
  const ansOf = (s, q) => q.type === 'scale' ? (s.rate || {})[q.k] : s[q.k];
  const answered = q => S.surveys.some(s => { const v = ansOf(s, q); return Array.isArray(v) ? v.length : v; });

  /* ---------- 登入安全：連續失敗暫時鎖定（前台、後台共用規則） ---------- */
  const locked = key => { const f = S.loginFail[key]; if (!f || !f.until) return 0; const ms = f.until - Date.now(); if (ms <= 0) { delete S.loginFail[key]; save(); return 0; } return Math.ceil(ms / 60000); };
  function loginFail(key, who) {
    const f = S.loginFail[key] = S.loginFail[key] || { n: 0 }; f.n++; const max = S.settings.loginMax; f.at = nowStr();
    if (f.n >= max) { f.until = Date.now() + S.settings.lockMin * 60000; log('登入鎖定', who, '連續失敗 ' + f.n + ' 次', '鎖定 ' + S.settings.lockMin + ' 分鐘', '成功', { op: '系統', role: '系統' }); }
    save(); return max - f.n;
  }
  const loginOk = key => { delete S.loginFail[key]; save(); };
  const failText = left => left > 0 ? '帳號或密碼錯誤，再錯 ' + left + ' 次將暫時鎖定。' : lockText(S.settings.lockMin);
  const lockText = min => '連續登入失敗，此帳號已暫時鎖定，請於 ' + min + ' 分鐘後再試。';
  function newMessage(m) { const o = Object.assign({ id: 'N' + Date.now() + '_' + S.messages.length, st: '草稿', at: nowStr(), channels: ['Email'], sms: 0, by: actor().op, owner: '' }, m); S.messages.unshift(o); save(); return o; }
  function sendMessage(m) {
    m.to = m.audience.type === 'vendor' ? [m.audience.vendorId] : audienceIds(m.audience); m.fail = [];
    // 額度用完時，系統自動通知改以 Email 發送，不中斷必要通知
    if (m.auto && m.channels.includes('簡訊') && m.to.length * smsPer(m) > smsLeft()) { m.channels = m.channels.filter(c => c !== '簡訊'); m.noSms = true; }
    m.to.forEach(id => m.channels.forEach(ch => { if (id === 'M001' || m.audience.type === 'vendor') return; let h = 7; for (const x of id + ch) h = (h * 31 + x.charCodeAt(0)) % 997; if (h < 28) m.fail.push({ mid: id, ch, err: ch === 'Email' ? '信箱不存在，退信' : '門號無法接收' }); }));
    m.sms = m.channels.includes('簡訊') ? m.to.length * smsPer(m) : 0; m.st = '已發送'; m.sentAt = nowStr(); save(); return m;
  }
  const autoMessage = m => sendMessage(newMessage(Object.assign({ auto: true, by: '系統' }, m)));

  /* ---------- 候補與遞補確認 ---------- */
  const nextQ = cid => Math.max(0, ...S.enr.filter(e => e.courseId === cid).map(e => e.q || 0)) + 1;
  const waitList = cid => enrOf(cid, ['候補']).sort((a, b) => a.q - b.q);
  const waitPos = e => waitList(e.courseId).findIndex(x => x.id === e.id) + 1;
  const waitOpen = c => !c.waitEnd || nowStr() <= c.waitEnd.replace('T', ' ');
  function offer(e) {
    const c = courseOf(e.courseId); e.status = '待確認遞補'; e.why = ''; e.offerAt = nowStr(); e.offerDue = addHours(e.offerAt, c.confirmHrs || S.settings.confirmHrs);
    S.waitlog.push({ id: 'WL' + (S.waitlog.length + 1), courseId: c.id, enrId: e.id, memberId: e.memberId, q: e.q, at: e.offerAt, due: e.offerDue, result: '', resAt: '' });
    autoMessage({ title: '【候補遞補】' + c.name + '有名額，請確認是否參加', body: '您候補的「' + c.name + '」已有名額。請於 ' + e.offerDue + ' 前至「會員中心 → 我的課表」確認參加或放棄；逾期將通知下一順位。', channels: ['Email', '簡訊'], audience: { type: 'member', memberId: e.memberId } });
    log('報名狀態變更', c.id + ' ' + c.name + '／' + maskName(memberOf(e.memberId).name), '候補', '待確認遞補（期限 ' + e.offerDue + '）', '成功', { op: '系統', role: '系統' });
    return e;
  }
  function offerNext(cid) {
    const c = courseOf(cid); let first = null, guard = 0;
    while (guard++ < 50) { const v = view(c); if (v.occ >= c.cap || v.st === '已結束' || !waitOpen(c)) break; const w = waitList(cid)[0]; if (!w) break; offer(w); first = first || w; }
    return first;
  }
  // result：確認參加／放棄遞補／逾期未確認
  function answerOffer(id, result, who) {
    const e = S.enr.find(x => x.id === id); if (!e || e.status !== '待確認遞補') return null; const c = courseOf(e.courseId), m = memberOf(e.memberId);
    const w = S.waitlog.slice().reverse().find(x => x.enrId === id && !x.result); if (w) { w.result = result; w.resAt = nowStr(); }
    const yes = result === '確認參加'; e.status = yes ? '已錄取' : '取消'; e.why = yes ? '' : result; let next = null;
    log('報名狀態變更', c.id + ' ' + c.name + '／' + maskName(m.name), '待確認遞補', yes ? '已錄取（民眾確認參加）' : '取消（' + result + '）', '成功', who);
    if (yes) autoMessage({ title: '【遞補確認】' + c.name + '：學員已確認參加', body: maskName(m.name) + ' 已於 ' + nowStr() + ' 確認遞補「' + c.name + '」，狀態更新為已錄取。', channels: ['Email'], audience: { type: 'vendor', vendorId: c.vendor } });
    else if (result !== '逾期未確認' || c.expire !== 'hold') next = offerNext(c.id);
    save(); return { e, next };
  }
  function checkExpired() { S.enr.filter(e => e.status === '待確認遞補' && e.offerDue < nowStr()).forEach(e => answerOffer(e.id, '逾期未確認', { op: '系統', role: '系統' })); }

  function setEnr(id, st, why) {
    const e = S.enr.find(x => x.id === id); if (!e || e.status === st) return null; const was = e.status, c = courseOf(e.courseId);
    if (st === '待確認遞補') { if (!e.q) e.q = nextQ(c.id); offer(e); save(); return { e, promoted: null }; }
    if (was === '待確認遞補') { const w = S.waitlog.slice().reverse().find(x => x.enrId === id && !x.result); if (w) { w.result = st === '已錄取' ? '後台改為錄取' : '後台改為' + st; w.resAt = nowStr(); } }
    if (st === '退班') e.dropAt = nowStr(); else delete e.dropAt;
    e.status = st; e.why = why || ''; if (st === '候補') e.q = nextQ(c.id);
    log('報名狀態變更', c.id + ' ' + c.name + '／' + maskName(memberOf(e.memberId).name), was, st + (why ? '（' + why + '）' : ''));
    const promoted = OCC.includes(was) && !OCC.includes(st) ? offerNext(c.id) : null;
    save(); return { e, promoted };
  }
  const reaches = (m, mid) => { const a = m.audience; return a.type === 'all' || (a.type === 'member' && a.memberId === mid) || (['course', 'project'].includes(a.type) && S.enr.some(e => e.memberId === mid && ACTIVE.includes(e.status) && (a.type === 'course' ? e.courseId === a.courseId : (courseOf(e.courseId) || {}).proj === a.projectId))); };
  const messagesFor = mid => S.messages.filter(m => m.st === '已發送' && reaches(m, mid)).sort((a, b) => b.sentAt.localeCompare(a.sentAt));
  function audienceIds(a) { const ids = new Set(); if (a.type === 'all') S.members.forEach(m => ids.add(m.id)); else if (a.type === 'member') ids.add(a.memberId); else S.enr.forEach(e => { if (!ACTIVE.includes(e.status)) return; const c = courseOf(e.courseId); if ((a.type === 'course' && e.courseId === a.courseId) || (a.type === 'project' && c && c.proj === a.projectId)) ids.add(e.memberId); }); return Array.from(ids); }

  /* ---------- 出席 ---------- */
  const attRec = (cid, n, mid) => (((S.att[cid] || {})[n]) || {})[mid];
  function setAtt(cid, n, mid, rec) { S.att[cid] = S.att[cid] || {}; S.att[cid][n] = S.att[cid][n] || {}; if (rec) S.att[cid][n][mid] = rec; else delete S.att[cid][n][mid]; save(); }
  // 應出席名單：已錄取，加上在該日之後才退班的學員（退班前的紀錄保留）
  const takers = cid => { const E = enrOf(cid, ['已錄取', '退班']), on = new Set(E.filter(e => e.status === '已錄取').map(e => e.memberId)); return E.filter(e => e.status === '已錄取' || !on.has(e.memberId)); };
  const due = (e, date) => e.status === '已錄取' || (e.dropAt || '').slice(0, 10) > date;
  const rosterAt = (cid, date) => takers(cid).filter(e => due(e, date));
  const ATT = { P: '出席', A: '缺席', L: '請假' };
  // 補登／更正：保留原紀錄、更正內容、操作人與時間
  function fixAtt(cid, n, mid, st, reason, file) {
    const c = courseOf(cid), ses = sessionsOf(c)[n - 1], old = attRec(cid, n, mid), a = actor(); const from = old && old.s ? ATT[old.s] : '未登載', to = st ? ATT[st] : '未登載'; if (from === to) return false;
    const hist = ((old && old.hist) || []).concat({ at: nowStr(), by: a.op, role: a.role, from: from + (old && old.in ? '（' + (old.via || 'QR') + ' ' + old.in + '）' : ''), to, reason, file: file || '' });
    setAtt(cid, n, mid, Object.assign(st ? { s: st, via: '紙本補登' } : { via: '紙本補登' }, st === 'P' ? { in: ses.t0, out: ses.t1 } : {}, { hist }));
    log('出席補登', c.id + ' ' + c.name + ' 第 ' + n + ' 堂／' + maskName(memberOf(mid).name), from, to + '（' + reason + '）'); return true;
  }
  const attCount = (cid, n) => { const o = { P: 0, A: 0, L: 0, N: 0 }; rosterAt(cid, sessionsOf(courseOf(cid))[n - 1].date).forEach(e => { const x = (attRec(cid, n, e.memberId) || {}).s; o[x || 'N']++; }); return o; };
  const heldSessions = c => sessionsOf(c).filter(s => !s.cancelled && s.date < TODAY);
  function memberRate(cid, mid) { const c = courseOf(cid); const hs = heldSessions(c); if (!hs.length) return null; const p = hs.filter(s => (attRec(cid, s.n, mid) || {}).s === 'P').length; return { p, total: hs.length, rate: pct(p, hs.length) }; }
  function courseRate(cid) { const c = courseOf(cid); const hs = heldSessions(c); const adm = enrOf(cid, ['已錄取']); if (!hs.length || !adm.length) return null;
    const ros = hs.map(s => rosterAt(cid, s.date)), per = hs.map((s, i) => ros[i].filter(e => (attRec(cid, s.n, e.memberId) || {}).s === 'P').length); const rates = adm.map(e => memberRate(cid, e.memberId).rate);
    return { avg: pct(per.reduce((a, b) => a + b, 0), ros.reduce((a, b) => a + b.length, 0)), reach60: rates.filter(x => x >= 60).length, adm: adm.length, held: hs.length, per }; }

  /* ---------- 體適能 ---------- */
  const METRICS = {
    '一般': [{ k:'height', n:'身高', u:'cm', d:0 }, { k:'weight', n:'體重', u:'kg', d:0 }, { k:'bmi', n:'BMI', u:'', d:0 }, { k:'whr', n:'腰臀圍比', u:'', d:-1 }, { k:'situp', n:'仰臥捲腹', u:'次', d:1 }, { k:'sitreach', n:'坐姿體前彎', u:'cm', d:1 }, { k:'stepIdx', n:'心肺耐力（體力指數）', u:'', d:1 }],
    '銀髮': [{ k:'chairStand', n:'椅子坐立（下肢肌力）', u:'次', d:1 }, { k:'armCurl', n:'肱二頭肌屈舉（上肢肌力）', u:'次', d:1 }, { k:'stepInPlace', n:'原地站立抬膝（心肺）', u:'次', d:1 }, { k:'chairReach', n:'椅子坐姿體前彎', u:'cm', d:1 }]
  };
  const fitInfo = f => { const c = f.courseId && courseOf(f.courseId); return c ? { name: c.name, dist: c.dist, vendor: c.vendor, cid: c.id } : f.h || { name: '（未對應班級）', dist: '—', vendor: '' }; };
  const fitOf = mid => { const id = (memberOf(mid) || {}).idno; return S.fit.filter(f => f.memberId === mid || (f.idno && f.idno === id)).sort((a, b) => b.date.localeCompare(a.date)); };
  function fitPair(mid) { const l = fitOf(mid); const post = l.find(f => f.phase === '後測'); if (!post) return null; const pre = l.find(f => f.phase === '前測' && f.kind === post.kind && f.date < post.date); return pre ? { pre, post } : null; }
  function improve(pair) { if (!pair) return null; const ks = METRICS[pair.pre.kind].filter(m => m.d === 1).map(m => m.k); const arr = ks.map(k => pair.pre.v[k] ? (pair.post.v[k] - pair.pre.v[k]) * 100 / pair.pre.v[k] : 0); return Math.round(avg(arr) * 10) / 10; }
  const tw = d => { const [y, m, a] = d.split('-'); return String(+y - 1911).padStart(3, '0') + m + a; };

  /* ---------- 問卷 ---------- */
  const surveyDone = (mid, cid) => S.surveys.some(s => s.memberId === mid && s.courseId === cid);

  load(); checkExpired(); save();
  const validPw = p => /^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(p || '');
  const sortNews = L => L.slice().sort((a, b) => (b.tag === '置頂') - (a.tag === '置頂') || b.at.localeCompare(a.at));
  const activeBanners = () => S.banners.filter(b => b.on && (!b.start || b.start <= TODAY) && (!b.end || b.end >= TODAY)).sort((a, b) => a.order - b.order);
  window.Core = { FAQ_CATS, QSEC, QTYPE, SCALE, NEWS_TYPES, smsParts, smsUsed, smsLeft, byOrder, menus, surveyQs, ansOf, answered, locked, loginFail, loginOk, failText, lockText, canCancel, takers, due, rosterAt, ROLES, FUNCS, OCC, HIDDEN, ATT, PRIVACY_VER, setActor: f => { actor = f; }, actor: () => actor(), log, courseLog, maskName, smsPer, newMessage, sendMessage, waitList, waitPos, waitOpen, offerNext, answerOffer, checkExpired, fixAtt, attCount, fitInfo, validAcct, validArc, makeArc, addHours, syncVendors, reaches, NEWS_TAGS, validPw, sortNews, activeBanners, S, TODAY, DISTRICTS, CATS, PROJECTS, VENDORS, WK, ACTIVE, METRICS, save, reset, s2d, d2s, addDays, diffDays, fmtD, ageAt, nowTime, nowStr, pct, avg, rng, validId, makeId, maskId, maskPhone, tw,
    sessionsOf, enrOf, memberOf, courseOf, projOf, vendorOf, view, views, canEnroll, enroll, setEnr, messagesFor, audienceIds, attRec, setAtt, heldSessions, memberRate, courseRate, fitOf, fitPair, improve, surveyDone, longCount };
})();
