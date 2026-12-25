/* SheetMeadow Debt Payoff & Paycheck Budget App: screens. Plain JS, no framework. */
(function () {
  'use strict';
  const E = window.SMEngine, S = window.SMStore;
  const Q = new URLSearchParams(location.search);
  const DEMO = Q.has('demo');
  const FIXED = Q.get('today');                                   // for screenshots and tests only
  const SHOP_URL = 'https://www.etsy.com/listing/4645540058';
  const T = () => FIXED ? E.dn(FIXED) : E.localToday();
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const DOWL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const STRAT = { snowball: 'Snowball', avalanche: 'Avalanche', custom: 'Your order' };
  const STRAT_WHY = { snowball: 'Smallest balance first. Quick wins.', avalanche: 'Highest interest first. Least interest.', custom: 'You choose the order.' };
  const PAY_FREQS = ['weekly', 'biweekly', 'fourweekly', 'semimonthly', 'monthly'];
  const PAY_CHIP = { weekly: 'Weekly', biweekly: 'Every 2 weeks', fourweekly: 'Every 4 weeks', semimonthly: 'Twice a month', monthly: 'Monthly' };

  let s = S.load(DEMO, FIXED && Q.get('sample') ? E.dn(Q.get('sample')) : T());   // sample=: test option, a sample budget last used on that day
  const ui = { s: 'today', why: false, sheet: null, F: {}, billsTab: 'check', checkOff: 0, calOff: 0, setup: null, drag: null, ret: null };

  /* ---------------- formatting ---------------- */
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function money(n, cents) {
    const v = Math.abs(n), c = cents === true || (cents === 'auto' && Math.round(v * 100) % 100 !== 0);
    return (n < -0.004 ? '−' : '') + s.look.cur + v.toLocaleString('en-US', { minimumFractionDigits: c ? 2 : 0, maximumFractionDigits: c ? 2 : 0 });
  }
  const m2 = n => money(n, 'auto');
  const fmtD = n => { const t = E.ymd(n); return `${MON[t.m - 1]} ${t.d}`; };
  const fmtDW = n => `${DOW[E.dow(n)]} ${fmtD(n)}`;
  const fmtDWL = n => `${DOWL[E.dow(n)]}, ${fmtD(n)}`;
  const greet = () => { const h = FIXED ? 9 : new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
  const GROUP = d => d.type === 'card' ? 'card' : d.type === 'bnpl' ? 'bnpl' : d.type === 'other' ? 'other' : 'loan';
  const GROUP_LABEL = { card: 'Cards', loan: 'Loans', bnpl: 'Pay later', other: 'Other' };
  const QUICK = [['Coffee', 'coffee'], ['Lunch', 'food'], ['Gas', 'fuel'], ['Groceries', 'cart']];
  const fmtM = (y, m) => `${MON[m - 1]} ${y}`;
  const fmtYM = k => { const p = E.ymParse(k); return fmtM(p.y, p.m); };
  const fmtIso = i => i ? fmtD(E.dn(i)) + ' ' + i.slice(0, 4) : '';
  const ordinal = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
  const dueDay = d => d >= 31 ? 'last day' : ordinal(d);
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const rel = iso => { if (!iso) return 'never'; const sec = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
    if (sec < 10) return 'just now'; if (sec < 60) return `${Math.round(sec)} seconds ago`; if (sec < 3600) return plural(Math.round(sec / 60), 'minute') + ' ago';
    if (sec < 86400) return plural(Math.round(sec / 3600), 'hour') + ' ago'; return plural(Math.round(sec / 86400), 'day') + ' ago'; };
  const num = S.num;
  const debtById = id => s.debts.find(d => d.id === id);
  const live = () => s.debts.filter(d => d.balance > 0.005 || (d.startDate && E.dn(d.startDate) > T()));
  const planNow = over => live().length ? E.plan(s, T(), over) : null;

  /* ---------------- shell ---------------- */
  const IC = {
    today: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    bills: '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
    debts: '<svg viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/></svg>',
    plan: '<svg viewBox="0 0 24 24"><path d="M3 20h18M6 16l4-5 3 3 5-7"/><circle cx="18" cy="7" r="1.5"/></svg>',
    progress: '<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 3v9h9"/></svg>',
    calendar: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    settings: '<svg viewBox="0 0 24 24"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 1 2.6 5.9"/><path d="M4 18v-5h5"/></svg>',
    alert: '<svg viewBox="0 0 24 24"><path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.5v.1"/></svg>',
    coffee: '<svg viewBox="0 0 24 24"><path d="M5 9h11v5a4 4 0 01-4 4H9a4 4 0 01-4-4zM16 10h1.5a2.5 2.5 0 010 5H16M8 3v3M12 3v3"/></svg>',
    food: '<svg viewBox="0 0 24 24"><path d="M7 3v8M5 3v5a2 2 0 004 0V3M7 11v10M17 3c-2 2-2.5 5-2.5 8h2.5v10"/></svg>',
    fuel: '<svg viewBox="0 0 24 24"><path d="M5 21V5a2 2 0 012-2h6a2 2 0 012 2v16M5 21h10M15 9h2a2 2 0 012 2v5a1.5 1.5 0 003 0V8l-3-3"/><path d="M7.5 8h5"/></svg>',
    cart: '<svg viewBox="0 0 24 24"><path d="M3 4h2l2.5 11h10L20 8H6.5"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/></svg>',
    tcard: '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h3"/></svg>',
    tloan: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1 0-2-.5-2.5-1.5M12 6.5V8M12 16v1.5"/></svg>',
    tbnpl: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/><path d="M9 15l2 2 4-4"/></svg>',
    tother: '<svg viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/></svg>',

  };
  Object.keys(IC).forEach(k => { IC[k] = IC[k].replace('<svg ', '<svg class="i" aria-hidden="true" focusable="false" '); });
  const NAV_L = [['today', 'Today'], ['bills', 'Bills']], NAV_R = [['debts', 'Debts'], ['plan', 'Plan']];
  const NAV_DESK = [['today', 'Today'], ['bills', 'Bills'], ['debts', 'Debts'], ['plan', 'Plan'], ['calendar', 'Payoff calendar'], ['settings', 'Settings & backup']];
  const SCREENS = { today: scrToday, bills: scrBills, debts: scrDebts, plan: scrPlan, calendar: scrCalendar, progress: scrProgress, settings: scrSettings };
  const THEME_COLOR = { light: '#F2F5F6', dark: '#0E181C', white: '#FFFFFF' };

  function header(title, sub) {
    return `<div class="topbar"><div>${sub ? `<div class="sub">${sub}</div>` : ''}<h1>${title}</h1></div>
      <div class="topr">${s.sample ? `<button class="sample" onclick="A.go('settings')" title="Clear it in Settings">Sample data</button>` : ''}
      <button class="iconbtn hide-desk" onclick="A.go('settings')" aria-label="Settings and backup">${IC.settings}</button></div></div>
      ${DEMO ? demoBanner() : ''}`;
  }
  const demoBanner = () => `<div class="demo"><span>Demo · sample data · up to ${S.CAPS.debts} debts, ${S.CAPS.bills} bills and ${S.CAPS.spends} spends. Your entries move to the full app with a backup file.</span><a class="demobtn" href="${SHOP_URL}" target="_blank" rel="noopener">Get the full app</a></div>`;
  function render() {
    document.documentElement.dataset.theme = s.look.theme;
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => { m.content = THEME_COLOR[s.look.theme] || THEME_COLOR.light; m.removeAttribute('media'); });
    const root = document.getElementById('root');
    if (ui.setup) { root.innerHTML = `<div class="app"><main class="main setupmain">${scrSetup()}</main></div>`; renderSheet(); return; }
    const scr = (SCREENS[ui.s] || scrToday)();
    const active = ui.s === 'calendar' ? 'plan' : ui.s === 'progress' ? 'debts' : ui.s;
    const sideOn = k => ui.s === k || (k === 'debts' && ui.s === 'progress');
    const tabBtn = ([k, l]) => `<button class="${active === k ? 'on' : ''}" ${active === k ? 'aria-current="page"' : ''} onclick="A.go('${k}')"><span class="ti">${IC[k]}</span>${l}</button>`;
    root.innerHTML = `<div class="app">
      <nav class="side" aria-label="Main"><div class="brand">Debt Payoff &amp; Paycheck</div><div class="brandsub">by SheetMeadow</div>
        <button class="addnav" onclick="A.openAdd()">${IC.plus}Add</button>
        ${NAV_DESK.map(([k, l]) => `<button class="nav ${sideOn(k) ? 'on' : ''}" ${sideOn(k) ? 'aria-current="page"' : ''} onclick="A.go('${k}')">${IC[k]}${l}</button>`).join('')}
        <div class="grow"></div><div class="tiny muted" style="padding:0 8px">Saved <span class="savedago">${rel(s.savedAt)}</span></div></nav>
      <main class="main">${scr}</main>
      <nav class="tabbar" aria-label="Main">${NAV_L.map(tabBtn).join('')}<button class="fab" aria-label="Add a spend, bill or debt payment" onclick="A.openAdd()">${IC.plus}</button>${NAV_R.map(tabBtn).join('')}</nav>
    </div>`;
    renderSheet();
  }
  /* focus goes back to whatever opened the sheet (found again by its place in the page, since a save redraws the page) */
  const pathOf = el => { const root = document.getElementById('root'), p = []; while (el && el !== root && el.parentNode) { p.unshift(Array.prototype.indexOf.call(el.parentNode.children, el)); el = el.parentNode; } return el === root ? p : null; };
  const fromPath = p => { let el = document.getElementById('root'); for (const i of p) el = el && el.children[i]; return el; };
  function renderSheet() {
    const el = document.getElementById('sheet');
    if (!ui.sheet) {
      el.innerHTML = ''; document.body.classList.remove('locked');
      if (ui.ret) { const b = fromPath(ui.ret); ui.ret = null; if (b && b.focus) b.focus(); }
      return;
    }
    const fn = SHEETS[ui.sheet.type];
    el.innerHTML = `<div class="sheet-bg" onclick="if(event.target===this)A.close()"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetTitle"><div class="grab" aria-hidden="true"></div>${fn(ui.sheet)}</div></div>`;
    const ttl = el.querySelector('.sheet h3'); if (ttl) ttl.id = 'sheetTitle'; else el.querySelector('.sheet').setAttribute('aria-label', 'Dialog');
    document.body.classList.add('locked');
    const f = el.querySelector('[autofocus]');
    if (f && !ui.sheet.noFocus) setTimeout(() => { f.focus(); try { if (/^(text|search|)$/.test(f.type || '')) f.setSelectionRange(f.value.length, f.value.length); } catch (e) {} }, 30);
  }
  function commit(msg) { S.save(s, T()); render(); if (msg) toast(msg); }
  function toast(msg, act) {
    document.querySelectorAll('.toast').forEach(x => x.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status');
    const sp = document.createElement('span'); sp.textContent = msg; t.appendChild(sp);
    if (act) { const b = document.createElement('button'); b.type = 'button'; b.textContent = act.label; b.onclick = () => { t.remove(); act.fn(); }; t.appendChild(b); }
    document.body.appendChild(t); setTimeout(() => t.remove(), act ? 6000 : 2400);
  }
  function go(x) { ui.sheet = null; ui.ret = null; ui.why = false; if (location.hash !== '#' + x) location.hash = x; else { ui.s = x; render(); } window.scrollTo(0, 0); }
  function open(type, data) {
    if (!ui.sheet) { const a = document.activeElement; ui.ret = a && a !== document.body ? pathOf(a) : null; }
    ui.sheet = Object.assign({ type }, data || {}); ui.F = Object.assign({}, (data && data.F) || {}); renderSheet();
  }
  function close() { ui.sheet = null; renderSheet(); }

  /* ---------------- Today ---------------- */
  function scrToday() {
    const t = T();
    if (!(s.pay.amount > 0)) return header(greet(), fmtDWL(t)) + `
      <div class="card hero"><div class="label">Safe to spend today</div><div class="big num">–</div>
      <div class="small muted">Tell the app how you get paid and it works out a number for each day.</div>
      <button class="btn" style="margin-top:14px" onclick="A.setupStart()">Set up my pay (1 minute)</button></div>`;
    const v = E.today(s, t), c = v.cur;
    const pl = planNow();
    const away = S.awayInfo(s, t), rs = c.reset;
    const showLeft = v.prev.left >= 1 && pl && S.leftoverOk(s, v) && v.prev.start >= E.dn(s.createdAt.slice(0, 10)) - (s.sample ? 400 : 0) - 1;
    const due = c.lines.filter(l => l.kind !== 'setaside');
    const sets = c.lines.filter(l => l.kind === 'setaside');
    // pace: what a steady spender would have spent by the end of today, against what was spent
    const from = rs ? E.dn(rs.date) : c.start;                // after a catch-up the pace starts on that day
    const len = Math.max(1, c.next - from), elapsed = Math.min(len, Math.max(0, t - from) + 1);
    const expected = c.plan > 0 ? c.plan * elapsed / len : 0;
    const spentPct = c.plan > 0 ? Math.min(100, Math.max(0, c.spent / c.plan * 100)) : 100;
    const expPct = c.plan > 0 ? Math.min(100, expected / c.plan * 100) : 0;
    const diff = c.spent - expected, tol = Math.max(10, c.plan * 0.03);
    const pace = away.away ? `<div class="pace over">Nothing logged since ${fmtD(away.since)}</div>`
      : v.over > 0 ? `<div class="pace over">${IC.alert}${money(v.over, 'auto')} over for this paycheck</div>`
      : rs && from === t && !c.spent ? `<div class="pace">${IC.check}Caught up today</div>`
      : diff > tol ? `<div class="pace over">${IC.alert}${money(diff)} over pace</div>`
      : diff < -tol ? `<div class="pace">${IC.check}${money(-diff)} under pace</div>`
      : `<div class="pace">${IC.check}On pace</div>`;
    let h = header(greet(), fmtDWL(t)) + `<div class="grid2"><div>`;
    if (away.away) h += `<div class="note cu-card"><div class="ic">${IC.back}</div><div><span class="nt">Been away? Type your bank balance</span>Your number starts fresh from today. No need to fill in the days you missed.
      <div class="btnrow"><button class="btn" onclick="A.catchOpen()">Catch up</button><button class="btn ghost" onclick="A.upToDate()">I'm up to date</button></div></div></div>`;
    if (s.pay.variable && !c.payEntered && !away.away && (!rs || rs.payLate)) h += `<div class="card warn"><h2>Payday ${fmtD(c.start)}: how much came in?</h2>
      <div class="small">Your pay changes each check. Type what landed in your bank.</div>
      <div class="quick" style="margin-top:10px"><input class="field" id="vpay" inputmode="decimal" value="${s.pay.amount}" aria-label="Pay that came in"><button class="btn" onclick="A.setPay('${E.iso(c.start)}')">Save</button></div></div>`;
    if (S.backupDue(s, Date.now())) h += `<div class="card warn"><h2>Time for a backup</h2><div class="small">Last backup file: <b>${s.lastBackupAt ? fmtD(E.dn(s.lastBackupAt.slice(0, 10))) + ', ' + rel(s.lastBackupAt) : 'never'}</b>. A backup file keeps your numbers safe if the phone is lost or the browser is cleared.</div>
      <div class="btnrow" style="margin-top:10px"><button class="btn" onclick="A.backup()">Download backup</button><button class="btn ghost" onclick="A.nagLater()">Later</button></div></div>`;
    h += `<div class="herot"><div class="k">Safe to spend today</div>
      <div class="big num">${money(v.perDay)}<small>/ day</small></div>
      ${pace}
      <div class="pbar" role="progressbar" aria-label="Spent of this paycheck" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(spentPct)}" aria-valuetext="Spent ${m2(c.spent)} of ${money(Math.max(0, c.plan))}. Expected by now ${money(expected)}"><i style="width:${spentPct.toFixed(1)}%"></i><span class="mk" style="left:${expPct.toFixed(1)}%"></span></div>
      <div class="pl num"><span>Spent ${m2(c.spent)} of ${money(Math.max(0, c.plan))}</span><span>Expected by now ${money(expected)}</span></div>
      <div class="sub"><b>${money(c.left)}</b> left for ${plural(v.dleft, 'day')} · payday ${fmtDW(c.next)}</div>
      <div class="cu-links"><button class="why" onclick="A.toggleWhy()" aria-expanded="${ui.why}">${ui.why ? 'Hide the sum' : 'How is this worked out?'}</button><button class="why" onclick="A.catchOpen()">Use my bank balance</button></div>
      ${ui.why && rs ? catchBreakdown(v) : ui.why ? `<div class="breakdown num">
        <div class="row"><span>Paycheck, ${fmtD(c.start)}${s.pay.variable ? ` <button class="link" onclick="A.open('checkpay',{start:'${E.iso(c.start)}',F:{amount:${c.pay}}})">change</button>` : ''}</span><span>${m2(c.pay)}</span></div>
        ${c.carried ? `<div class="row"><span>Kept from last paycheck</span><span>+ ${m2(c.carried)}</span></div>` : ''}
        <div class="row"><span>Bills from this check (${c.lines.filter(l => l.counted > 0).length})</span><span>− ${m2(c.bills)}</span></div>
        <div class="row"><span>Savings</span><span>− ${m2(c.save)}</span></div>
        <div class="row"><span>Extra debt payment (your plan)</span><span>− ${m2(c.extra)}</span></div>
        <div class="row"><span>Spent since payday</span><span>− ${m2(c.spent)}</span></div>
        <div class="row total"><span>Left until payday</span><span>${m2(c.left)}</span></div>
        <div class="row"><span>÷ ${plural(v.dleft, 'day')} (today to ${fmtD(c.next - 1)})</span><span><b>${money(v.perDay)} a day</b></span></div>
        <div class="tiny muted" style="padding:6px 0 10px">Spend less today and tomorrow's number goes up. Bills are counted on the paycheck before their due date. Extra debt payment: ${m2(s.plan.extra)} a month from Plan, spread over your paychecks.</div>
      </div>` : ''}</div>`;
    if (v.tight && !away.away) {
      const big = v.nxt.lines.filter(l => l.counted > 0 && l.kind !== 'setaside').sort((a, b) => b.amount - a.amount).slice(0, 2).map(l => esc(l.name.replace(/ minimum$/, '')));
      h += `<div class="note"><div class="ic">${IC.alert}</div><div><span class="nt">Next paycheck is ${v.nxtLeft < 0 ? 'short' : 'tight'}</span>
        After bills, your <b>${fmtD(v.nxt.start)}</b> check leaves <b>${money(v.nxtLeft)}</b> for ${plural(v.nxt.next - v.nxt.start, 'day')}.${big.length > 1 ? ` ${big[0]} and ${big[1]} both land in it.` : ''}
        ${v.fix ? `<br><button class="btn amber" onclick="A.fixTight()">Pay ${esc(v.fix.name.replace(/ minimum$/, ''))} from this check</button>
        <div class="tiny">Moves it one paycheck earlier from now on. Change it back any time in Bills.</div>` : '<div class="tiny" style="margin-top:6px">Tip: spend a little less this check, or move a bill one check earlier in Bills.</div>'}</div></div>`;
    }
    h += `</div><div><div class="card"><h2>Log a spend ${c.spends.length ? `<button class="link" onclick="A.open('spends')">See all ${c.spends.length}</button>` : ''}</h2>
      <div class="qchips">${QUICK.map(([w]) => `<button class="qc" onclick="A.quickSpend('${w}')">${w}</button>`).join('')}</div>
      ${c.spends.length ? '' : '<div class="tiny muted" style="margin-top:8px">Nothing logged since payday. For anything else, use the + button.</div>'}</div>`;
    const tile = ({ l, i }) => {
      const on = l.paid, isDebt = l.kind === 'debt' || (l.bill && l.bill.debtId), nm = l.name.replace(/ minimum$/, '');
      return `<div class="tile ${on ? 'done' : ''} ${isDebt ? 'isdebt' : ''}"><div class="d">${l.late ? '<span class="latet">LATE</span>' : DOW[E.dow(l.due)].toUpperCase()}</div>
        <div class="n num"><span>${E.ymd(l.due).d}</span><button class="tick ${on ? 'on' : ''}" aria-pressed="${on}" aria-label="${on ? 'Paid' : 'Mark paid'}: ${esc(l.name)}, ${fmtDW(l.due)}" onclick="A.tick('cur',${i})">${on ? IC.check : ''}</button></div>
        <div class="w" title="${esc(l.name)}">${esc(nm)}</div><div class="a num ${l.kind === 'potbill' ? 'pot' : ''}">${m2(l.amount)}</div></div>`;
    };
    const items = due.map((l, i) => ({ l, i })).sort((a, b) => (b.l.late ? 1 : 0) - (a.l.late ? 1 : 0)), rest = items.length - 3;
    h += `<div class="card"><h2>Due before payday <button class="link" onclick="A.go('bills')">All bills</button></h2>
      ${due.length ? `<div class="strip">${items.slice(0, 3).map(tile).join('')}${rest > 0 ? `<button class="tile more" onclick="A.go('bills')" aria-label="${rest} more bills">+${rest}<br>more</button>` : ''}</div>` : '<div class="small muted">No bills in this paycheck.</div>'}
      ${sets.length && !rs ? `<div class="tiny muted" style="margin-top:8px">Also set aside this check: ${sets.map(l => `${esc(l.bill.name)} ${m2(l.amount)}`).join(', ')}.</div>` : ''}
      ${due.some(l => l.kind === 'potbill') ? '<div class="tiny muted" style="margin-top:6px">Grey amounts are paid from what you set aside.</div>' : ''}
      ${due.some(l => l.kind === 'debt') ? '<div class="tiny muted" style="margin-top:6px">Tick a debt payment and its balance goes down by itself.</div>' : ''}</div>`;
    if (pl) {
      const orig = S.origTotal(s), pct = orig > 0 ? Math.round((orig - S.totalDebt(s)) / orig * 100) : 0;
      h += `<div class="card"><h2>Debt-free <button class="link" onclick="A.go('plan')">Plan</button></h2>
        <div style="display:flex;justify-content:space-between;align-items:end;gap:10px">
        <div><div class="bignum2">${pl.never ? 'Not at this rate' : fmtM(pl.end.y, pl.end.m)}</div>
        <div class="small muted">${STRAT[s.plan.strat]} · ${money(s.plan.extra)} extra a month</div></div>
        <span class="pill good">${pct}% paid off</span></div>`;
      if (showLeft) {
        const amt = Math.floor(v.prev.left * 100) / 100;
        const target = debtById(pl.order.find(id => (debtById(id) || {}).balance > 0.005));
        const w = planNow({ lumps: [...s.plan.lumps, { ym: E.ymOf(T()), amount: amt }] });
        const sooner = pl.never || w.never ? 0 : pl.months - w.months;
        h += `<div class="leftover small">You had <b>${m2(amt)}</b> left from your ${fmtD(v.prev.start)} paycheck. Send it to <b>${esc(target ? target.name : 'your debt')}</b>?
          ${sooner > 0 ? `Debt-free <b>${plural(sooner, 'month')} sooner</b>.` : `You'd pay <b>${m2(Math.max(0, E.r2(pl.totalInt - w.totalInt)))} less interest</b>.`}
          <div class="btnrow" style="margin-top:10px"><button class="btn" onclick="A.leftover('debt')">Pay ${m2(amt)} extra</button><button class="btn ghost" onclick="A.leftover('keep')">Keep it</button></div></div>`;
      }
      h += `</div>`;
    } else if (!s.debts.length) h += `<div class="card"><h2>Debts</h2><div class="small muted">No debts added. Add them under Debts to see your debt-free date.</div></div>`;
    else h += `<div class="card"><h2>Debt-free</h2><div class="bignum2">Done ✓</div><div class="small muted">Every debt is paid off. Well done.</div></div>`;
    return h + `</div></div>`;
  }
  /** The sum under the Today number after a catch-up. */
  function catchBreakdown(v) {
    const c = v.cur, rs = c.reset, n = c.lines.filter(l => l.counted > 0).length;
    const row = (a, b, cls) => `<div class="row ${cls || ''}"><span>${a}</span><span>${b}</span></div>`;
    return `<div class="breakdown num">${row(`Bank balance you typed, ${fmtD(E.dn(rs.date))}`, m2(rs.balance))}
      ${rs.payLate ? row(`Paycheck, ${fmtD(c.start)}, still to land`, '+ ' + m2(c.pay)) : ''}
      ${row(`Bills kept aside (${n})`, '− ' + m2(c.bills))}
      ${c.pot ? row('Big bills, saved so far', '− ' + m2(c.pot)) : ''}${c.save ? row('Savings', '− ' + m2(c.save)) : ''}${c.extra ? row('Extra debt payment (your plan)', '− ' + m2(c.extra)) : ''}
      ${row('Spent since you caught up', '− ' + m2(c.spent))}${row('Left until payday', m2(c.left), 'total')}
      ${row(`÷ ${plural(v.dleft, 'day')} (today to ${fmtD(c.next - 1)})`, `<b>${money(v.perDay)} a day</b>`)}
      <div class="tiny" style="padding:6px 0 0">From your next paycheck, the usual sum is back.</div>
      <button class="why" onclick="A.catchUndo()">Undo this catch-up</button></div>`;
  }
  function lineRow(l, where, i) {
    const on = l.paid;
    const kindPill = l.kind === 'debt' || (l.bill && l.bill.debtId) ? ' · <span class="pill amber">debt</span>' : l.kind === 'potbill' ? ' · <span class="pill">from set-aside</span>' : '';
    return `<div class="row"><div class="l" style="display:flex;gap:10px;align-items:center">
      <button class="tick ${on ? 'on' : ''}" aria-pressed="${on}" aria-label="${on ? 'Paid' : 'Mark paid'}: ${esc(l.name)}" onclick="A.tick('${where}',${i})">${on ? IC.check : ''}</button>
      <div><div class="${on ? 'done' : ''}">${esc(l.name)}</div><div class="tiny muted">${fmtDW(l.due)}${l.late ? ' · <span class="pill amber">late</span>' : ''}${kindPill}</div></div></div>
      <div class="r num">${m2(l.amount)}</div></div>`;
  }

  /* ---------------- Bills ---------------- */
  function checkFromOffset(off) {
    const t = T(), c0 = E.checkAt(s.pay, t);
    const P = E.paydays(s.pay, c0.start - 400, c0.start + 400);
    const i = P.indexOf(c0.start) + off;
    return { P, i, c: off === 0 ? E.today(s, t).cur : E.checkDetail(s, P, i) };
  }
  function billWhen(b) {
    if (b.often === 'once') return fmtIso(b.first);
    if (b.often === 'weekly' || b.often === 'biweekly') return b.first ? `from ${fmtIso(b.first)}` : 'add a first date';
    if (b.often === 'semimonthly') return `${dueDay(b.day)} and ${dueDay(b.day2 || 31)}`;
    if (b.often === 'monthly') return dueDay(b.day);
    if (!b.first) return 'add a first date';
    const f = E.ymd(E.dn(b.first)), n = E.CYCLE[b.often];
    const ms = []; for (let k = 0; k < 12; k += n) ms.push(MON[(f.m - 1 + k) % 12]);
    return `${ms.join(', ')} ${dueDay(b.day || f.d)}`;
  }
  function billFrom(b) {
    const t = T();
    if (E.isSetAside(b)) return `${m2(E.setAsidePerCheck(b, s.pay.freq))} set aside each check`;
    const ds = E.dueDates(b, t, t + 400); if (!ds.length) return b.often === 'once' ? 'done' : 'no more dates';
    const P = E.paydays(s.pay, t - 200, t + 460); const k = E.placeIndex(P, ds[0], b.before);
    return `next ${fmtD(ds[0])} → ${k >= 0 ? fmtD(P[k]) : '?'} check${b.before ? ' (one earlier)' : ''}`;
  }
  function scrBills() {
    const tab = ui.billsTab;
    let h = header('Bills', 'Any frequency · placed on the paycheck before the due date') + `
      <div class="seg" role="tablist" style="margin-bottom:12px">${[['check', 'This paycheck'], ['all', 'All bills'], ['month', 'By month']].map(([k, l]) => `<button role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" onclick="A.billsTab('${k}')">${l}</button>`).join('')}</div>`;
    if (!(s.pay.amount > 0) && tab === 'check') return h + `<div class="card small">Set your pay first, so the app knows your paydays. <button class="btn" style="margin-top:10px" onclick="A.setupStart()">Set up my pay</button></div>`;
    if (tab === 'check') {
      const { c } = checkFromOffset(ui.checkOff);
      const status = c.plan < 0 ? '<span class="pill amber">short</span>' : '';
      h += `<div class="grid2"><div><div class="card">
        <h2><span>${fmtD(c.start)} paycheck ${status}<div class="tiny muted" style="font-weight:400">covers ${fmtD(c.start)} – ${fmtD(c.next - 1)}${ui.checkOff === 0 ? ' · now' : ''}</div></span>
        <span class="nowrap"><button class="mv" aria-label="Earlier paycheck" onclick="A.checkOff(-1)">‹</button> <button class="mv" aria-label="Later paycheck" onclick="A.checkOff(1)">›</button></span></h2>
        ${c.lines.map((l, i) => c.reset && l.kind === 'setaside' ? '' : l.kind === 'setaside'
          ? `<div class="row"><div class="l"><div>${esc(l.bill.name)} <span class="pill">set aside</span></div><div class="tiny muted">${E.OFTEN_LABEL[l.bill.often].toLowerCase()} ${m2(l.bill.amount)} → ${m2(l.amount)} a check</div></div><div class="r num">${m2(l.amount)}</div></div>`
          : ui.checkOff === 0 ? lineRow(l, 'bills', i)
          : `<div class="row"><div class="l"><div>${esc(l.name)}${l.kind === 'debt' ? ' <span class="pill amber">debt</span>' : ''}${l.kind === 'potbill' ? ' <span class="pill">from set-aside</span>' : ''}</div><div class="tiny muted">due ${fmtDW(l.due)}${l.paid ? ' · paid' : ''}</div></div><div class="r num">${l.kind === 'potbill' ? '<span class="muted">' + m2(l.amount) + '</span>' : m2(l.amount)}</div></div>`).join('') || '<div class="small muted">No bills in this paycheck.</div>'}
        <div class="row total num"><span>${c.reset ? `Still to pay when you caught up, ${fmtD(E.dn(c.reset.date))}` : 'From this paycheck'}</span><span>${m2(c.bills)}</span></div>
        <div class="row small num">${c.reset ? `<span>Bank balance you typed${c.reset.payLate ? ', plus your pay' : ''}</span><span>${m2(c.reset.balance + (c.reset.payLate ? c.pay : 0))}</span>` : `<span>Pay${c.payEntered ? '' : (s.pay.variable ? ' (usual)' : '')}</span><span>${m2(c.pay)}</span>`}</div>
        ${c.reset && c.pot ? `<div class="row small num"><span>Big bills, saved so far</span><span>${m2(c.pot)}</span></div>` : ''}
        <div class="row small num"><span>Left after bills, savings and extra debt payment</span><span><b>${m2(c.plan)}</b></span></div>
      </div></div><div>${bigBillsNote()}
        <div class="card small muted">A bill is paid from the last paycheck on or before its due date, the same rule as the SheetMeadow Paycheck Planner. "One check earlier" moves it back one paycheck.</div></div></div>`;
    } else if (tab === 'all') {
      h += `<div class="grid2"><div><div class="card"><h2>All bills <button class="link" onclick="A.editBill()">+ Add bill</button></h2>
        ${s.bills.length ? s.bills.map(b => `<button class="row rowbtn" onclick="A.editBill('${b.id}')"><div class="l"><div>${esc(b.name)}${b.debtId ? ' <span class="pill amber">debt</span>' : ''}</div><div class="tiny muted">${E.OFTEN_LABEL[b.often]} · due ${billWhen(b)} · ${billFrom(b)}${b.note ? ' · ' + esc(b.note) : ''}</div></div><div class="r num">${m2(b.amount)}</div></button>`).join('') : '<div class="small muted">No bills yet. Add the big ones first: rent, phone, insurance.</div>'}
        ${S.capReached(s, 'bills') ? `<div class="tiny" style="margin-top:6px">Demo limit: ${S.CAPS.bills} bills.</div>` : ''}</div></div><div>
        <div class="card"><h2>Debt payments <button class="link" onclick="A.go('debts')">Debts</button></h2>
        ${live().filter(d => !s.bills.some(b => b.debtId === d.id)).map(d => `<div class="row"><div class="l"><div>${esc(d.name)} <span class="pill amber">debt</span></div><div class="tiny muted">${d.bnpl ? `${m2(d.bnpl.each)} ${E.OFTEN_LABEL[d.bnpl.freq].toLowerCase()}` : `Monthly · due ${dueDay(d.due || 1)}`}${d.payBefore ? ' · one check earlier' : ''}</div></div><div class="r num">${m2(d.bnpl ? d.bnpl.each : Math.min(d.min, d.balance))}</div></div>`).join('') || '<div class="small muted">No debt payments.</div>'}
        <div class="tiny muted" style="margin-top:6px">Debt minimums show here by themselves from your Debts list.</div></div>${bigBillsNote()}</div></div>`;
    } else {
      const t = E.ymd(T());
      h += `<div class="grid3">`;
      for (let k = 0; k < 3; k++) {
        const m = E.ymAdd(t.y, t.m, k), a = E.mk(m.y, m.m, 1), z = E.mk(m.y, m.m, 31);
        const items = [];
        s.bills.forEach(b => E.dueDates(b, a, z).forEach(d => items.push({ d, name: b.name, amt: b.amount, debt: !!b.debtId })));
        s.debts.forEach(dd => { if (s.bills.some(b => b.debtId === dd.id)) return; E.debtPayments(dd, a, z, s).forEach(p => items.push({ d: p.due, name: dd.name, amt: p.amount, debt: true, paid: p.paid })); });
        items.sort((x, y) => x.d - y.d);
        h += `<div class="card"><h2>${MONTH[m.m - 1]} ${m.y} <span class="pill">${m2(items.reduce((u, x) => u + x.amt, 0))}</span></h2>
          ${items.map(x => `<div class="row small"><span>${fmtD(x.d)} · ${esc(x.name)}${x.debt ? ' <span class="pill amber">debt</span>' : ''}</span><span class="num">${m2(x.amt)}</span></div>`).join('') || '<div class="small muted">Nothing due.</div>'}</div>`;
      }
      h += `</div>`;
    }
    return h;
  }
  function bigBillsNote() {
    const big = s.bills.filter(E.isSetAside);
    if (!big.length || !(s.pay.amount > 0)) return '';
    const b = big[0];
    return `<div class="card"><div class="small"><b>Big bills, no surprise.</b> ${esc(b.name)} is ${m2(b.amount)} ${E.OFTEN_LABEL[b.often].toLowerCase()}, so the app sets aside ${m2(E.setAsidePerCheck(b, s.pay.freq))} from each paycheck. It's in your Today number already.</div></div>`;
  }

  /* ---------------- Debts ---------------- */
  const tIcon = d => IC['t' + GROUP(d)];
  function monthAtFrac(pl, orig, frac) {
    if (!pl) return null; const k = pl.curve.findIndex(v => v <= orig * (1 - frac) + 0.005); if (k < 0) return null;
    const t = E.ymd(T()), m = E.ymAdd(t.y, t.m, k); return fmtM(m.y, m.m);
  }
  function scrDebts() {
    const pl = planNow();
    const total = S.totalDebt(s);
    const act = live(), done = s.debts.filter(d => !act.includes(d));
    if (pl) act.sort((a, b) => pl.order.indexOf(a.id) - pl.order.indexOf(b.id));
    const cards = s.debts.filter(d => d.type === 'card' && d.limit > 0);
    const cBal = cards.reduce((u, d) => u + d.balance, 0), cLim = cards.reduce((u, d) => u + d.limit, 0);
    const firstId = pl && pl.order.find(id => (debtById(id) || {}).balance > 0.005);
    const orig = S.origTotal(s), paid = Math.max(0, orig - total), pctAll = orig > 0 ? Math.round(paid / orig * 100) : 0;
    const nextMs = [25, 50, 75, 100].find(m => pctAll < m);
    const nextTxt = nextMs && monthAtFrac(pl, orig, nextMs / 100) ? ` · next ${nextMs}% ${monthAtFrac(pl, orig, nextMs / 100)}` : '';
    const withBal = s.debts.filter(d => d.balance > 0.005), groups = ['card', 'loan', 'bnpl', 'other'].filter(g => withBal.some(d => GROUP(d) === g));
    let h = header('Debts', s.debts.length ? plural(act.length, 'debt') : 'Add what you owe') + `<div class="grid2"><div>`;
    if (s.debts.length) h += `<div class="card sum"><div class="k">Still to pay</div><div class="bignum num">${money(total)}</div>
      ${withBal.length ? `<div class="stack" role="img" aria-label="Debt by type: ${groups.map(g => GROUP_LABEL[g] + ' ' + money(withBal.filter(d => GROUP(d) === g).reduce((u, d) => u + d.balance, 0))).join(', ')}">${withBal.map(d => `<i style="flex:${d.balance} 1 0;background:var(--t-${GROUP(d)})"></i>`).join('')}</div>
      <div class="leg">${groups.map(g => `<span><i style="background:var(--t-${g})"></i>${GROUP_LABEL[g]}</span>`).join('')}</div>` : ''}
      <div class="prog"><div class="t"><span>Paid off so far</span><b class="num">${money(paid)} of ${money(orig)}</b></div>
      <div class="bar teal" role="progressbar" aria-label="Paid off" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pctAll}"><i style="width:${pctAll}%"></i></div>
      <div class="free"><div><span class="muted small">Debt-free</span><div class="bignum2" style="font-size:22px">${!pl ? 'Done ✓' : pl.never ? 'Not at this rate' : fmtM(pl.end.y, pl.end.m)}</div></div><span class="pill good">${pctAll}% paid${nextTxt}</span></div>
      <button class="link blk" onclick="A.go('progress')">Milestones and history ›</button></div></div>`;
    h += `<div class="card dlist">` + (act.map(d => {
      const pct = d.orig > 0 ? Math.max(0, Math.min(100, Math.round((d.orig - d.balance) / d.orig * 100))) : 0;
      const po = pl && pl.paidOff[d.id]; const u = d.type === 'card' && d.limit > 0 ? Math.round(d.balance / d.limit * 100) : null;
      const ps = pl && E.promoStatus(d, pl, T());
      const left = d.bnpl ? E.debtPayments(d, -1e7, 1e7, s).filter(p => !p.paid).length : 0;
      const g = GROUP(d);
      return `<button class="drow" onclick="A.open('debt',{id:'${d.id}'})"><span class="ico" style="background:var(--t-${g})">${tIcon(d)}</span>
        <span class="dmid"><span class="dnm">${esc(d.name)}${d.id === firstId ? '<span class="first">Paying first</span>' : ''}</span>
        <span class="dmeta num" style="display:block">${S.DEBT_TYPES[d.type] || 'Other'} · ${fmtApr(d.apr)}%${d.bnpl ? ` · ${m2(d.bnpl.each)} ${E.OFTEN_LABEL[d.bnpl.freq].toLowerCase()} · ${left} left` : ` · min ${m2(d.min)} · due ${dueDay(d.due || 1)}`}${d.startDate && E.dn(d.startDate) > T() ? ' · starts ' + fmtIso(d.startDate) : ''}</span>
        ${u !== null || (ps && !ps.ended && !ps.ok) ? `<span class="dpills">${u !== null ? `<span class="pill ${u >= 30 ? 'amber' : 'good'}">${u}% of limit used</span>` : ''}${ps && !ps.ended && !ps.ok ? `<span class="pill amber">promo ends ${fmtIso(d.promoEnd)}</span>` : ''}</span>` : ''}
        <span class="dbar" role="progressbar" aria-label="${esc(d.name)} paid off" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%;background:var(--t-${g})"></i></span></span>
        <span class="drr"><b class="num">${m2(d.balance)}</b><small>${po ? fmtM(po.y, po.m) : pl && pl.never ? 'not at this rate' : '–'}</small></span></button>`;
    }).join('') + done.map(d => `<button class="drow paidoff" onclick="A.open('debt',{id:'${d.id}'})"><span class="ico" style="background:var(--t-${GROUP(d)})">${tIcon(d)}</span><span class="dmid"><span class="dnm">${esc(d.name)}</span><span class="dmeta" style="display:block">${m2(d.orig)} cleared</span></span><span class="pill good">✓ paid off</span></button>`).join('') || '<div class="small muted" style="padding:10px 0">No debts yet. Add the first one below.</div>') + `</div>`;
    h += `<button class="btn ghost block" style="margin-bottom:12px" onclick="A.editDebt()">+ Add a debt</button>${S.capReached(s, 'debts') ? `<div class="tiny" style="margin:-6px 0 12px">Demo limit: ${S.CAPS.debts} debts.</div>` : ''}</div><div>`;
    if (cards.length) h += `<div class="card"><h2>Credit cards</h2>
      <div class="row"><span>Overall card use</span><span class="pill ${cBal / cLim >= .3 ? 'amber' : 'good'}">${Math.round(cBal / cLim * 100)}% of limits</span></div>
      ${cards.map(d => `<div class="row"><span>${esc(d.name)}</span><span class="num">${m2(d.balance)} of ${m2(d.limit)} · ${Math.round(d.balance / d.limit * 100)}%</span></div>`).join('')}
      <div class="tiny muted" style="margin-top:6px">Balance ÷ credit limit. Loans have no limit, so they're left out.</div></div>`;
    if (s.debts.length) h += `<div class="card"><h2>Interest, debt by debt</h2>
      <div class="row tiny muted"><span>Debt</span><span>paid so far · still to pay</span></div>
      ${s.debts.map(d => `<div class="row num"><span>${esc(d.name)}</span><span>${m2(d.intPaid || 0)} · <b>${m2(pl ? pl.intEach[d.id] || 0 : 0)}</b></span></div>`).join('')}
      <div class="row total num"><span>Total</span><span>${m2(s.debts.reduce((u, d) => u + (d.intPaid || 0), 0))} · ${m2(pl ? pl.totalInt : 0)}</span></div>
      <div class="tiny muted" style="margin-top:6px">"Paid so far" is estimated each month from your balance and APR (plus any figure you typed). "Still to pay" follows your plan.</div></div>`;
    h += `<div class="card small muted">Debt types: credit card, personal loan, car loan, mortgage, student loan, pay later (BNPL), other. Settings for each debt are inside it (tap a debt).</div>`;
    return h + `</div></div>`;
  }
  const fmtApr = a => (+a || 0).toFixed((+a || 0) % 1 ? 2 : 0);

  /* ---------------- Plan ---------------- */
  /** Balance over time: the chosen plan (solid) against minimums only (grey dashed). Real schedule data from the engine. */
  function planChart(cur, minOnly) {
    const phone = window.innerWidth < 900, W = phone ? 340 : 480, H = phone ? 190 : 210, L = 42, R = 14, TOP = 10, BOT = 28;
    const total = S.totalDebt(s), curLen = cur.r.curve.length;
    const N = Math.max(2, cur.r.never ? Math.min(curLen, 120) : curLen);
    const vC = i => i === 0 ? total : (cur.r.curve[i] != null ? cur.r.curve[i] : 0);
    const vM = i => i === 0 ? total : (minOnly.curve[i] != null ? minOnly.curve[i] : 0);
    let max = total; for (let i = 0; i < N; i++) max = Math.max(max, vC(i), vM(i)); max = Math.max(max, 1);
    const x = i => L + i * (W - L - R) / (N - 1), y = v => TOP + (1 - v / max) * (H - TOP - BOT);
    const path = f => Array.from({ length: N }, (_, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(f(i)).toFixed(1)}`).join('');
    const t0 = E.ymd(T()), startLbl = fmtM(t0.y, t0.m), endX = x(N - 1);
    const endLbl = cur.r.never ? '' : fmtM(cur.r.end.y, cur.r.end.m);
    const years = Math.ceil(N / 12), stride = Math.max(1, Math.ceil(years / 5));
    let ticks = '';
    for (let Y = t0.y + 1; ; Y++) {                                   // a tick at every 1 January inside the range, placed by month
      const k = (Y - t0.y) * 12 + 1 - t0.m; if (k >= N - 1) break;
      if ((Y - t0.y - 1) % stride) continue;
      const px = x(k); if (px - L < 62 || (endLbl && endX - px < 62)) continue;
      ticks += `<path d="M${px.toFixed(1)},${y(0)}v4" stroke="var(--edge)"/><text x="${px.toFixed(1)}" y="${H - 6}" text-anchor="middle">${Y}</text>`;
    }
    const kf = v => v >= 1000 ? s.look.cur + Math.round(v / 1000) + 'k' : s.look.cur + Math.round(v);
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Total debt over time. ${STRAT[cur.k]}: ${cur.r.never ? 'not cleared at this rate' : 'debt-free ' + endLbl}. Minimums only: ${minOnly.never ? 'never cleared' : 'debt-free ' + fmtM(minOnly.end.y, minOnly.end.m)}.">
      ${[0, .5, 1].map(f => `<path d="M${L},${y(max * f).toFixed(1)}H${W - R}" stroke="var(--track)" stroke-width="1"/><text x="${L - 5}" y="${(y(max * f) + 4).toFixed(1)}" text-anchor="end">${kf(max * f)}</text>`).join('')}
      <path d="${path(vM)}" fill="none" stroke="var(--grey)" stroke-width="2.5" stroke-dasharray="6 5"/>
      <path d="${path(vC)}" fill="none" stroke="var(--pri2)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${endX.toFixed(1)}" cy="${y(vC(N - 1)).toFixed(1)}" r="5" fill="var(--pri2)"/>
      <text x="${L}" y="${H - 6}">${startLbl}</text>${ticks}${endLbl ? `<text x="${endX.toFixed(1)}" y="${H - 6}" text-anchor="end">${endLbl}</text>` : ''}</svg>`;
  }
  function scrPlan() {
    if (!live().length) return header('Your plan', 'Compare three ways to pay') + `<div class="card small">Add your debts first, then compare snowball, avalanche and your own order here. <button class="btn" style="margin-top:10px" onclick="A.go('debts')">Go to Debts</button></div>`;
    const R = ['snowball', 'avalanche', 'custom'].map(k => ({ k, r: planNow({ strat: k }) }));
    const minOnly = planNow({ strat: 'minimums' });
    const cur = R.find(x => x.k === s.plan.strat) || R[1];
    const mins = live().reduce((u, d) => u + (d.bnpl ? 0 : Math.min(d.min, d.balance)), 0);
    const promos = live().map(d => ({ d, p: E.promoStatus(d, cur.r, T()) })).filter(x => x.p && !x.p.ended && !x.p.ok);
    const tryP = planNow({ extra: (s.plan.extra || 0) + 200 });
    const nudge = tryP && !tryP.never && (cur.r.never || tryP.months < cur.r.months) ? `Try ${money((s.plan.extra || 0) + 200)} → debt-free ${fmtM(tryP.end.y, tryP.end.m)}` : '';
    const saved = minOnly.never ? 'minimums alone never clear it' : `${money(Math.max(0, minOnly.totalInt - cur.r.totalInt))} saved`;
    const maxInt = Math.max(1, ...[minOnly, ...R.map(x => x.r)].filter(r => !r.never).map(r => r.totalInt));
    const cmpRow = (name, r, col, chosen) => `<div class="cmp"><div class="nm ${chosen ? '' : ''}"><div style="font-weight:${chosen ? 750 : 600}">${name}${chosen ? ' <span class="pill">chosen</span>' : ''}</div><div class="tiny muted">${r.never ? 'never cleared' : fmtM(r.end.y, r.end.m)}</div></div>
      <div class="b"><i style="width:${r.never ? 100 : Math.max(2, r.totalInt / maxInt * 100).toFixed(1)}%;background:${col}"></i></div><div class="v num">${r.never ? 'No end' : money(r.totalInt)}</div></div>`;
    let h = header('Your plan', `${STRAT[cur.k]} · chosen`) + `
      <div class="card" style="text-align:center"><div class="muted" style="font-size:14px;font-weight:650">Extra toward debt each month</div>
      <div class="stepper" style="justify-content:center;margin:6px 0 2px"><button aria-label="25 less" onclick="A.extra(-25)">−</button><input class="val num" id="extraIn" inputmode="decimal" aria-label="Extra each month" value="${money(s.plan.extra)}" onchange="A.extraSet(this.value)"><button aria-label="25 more" onclick="A.extra(25)">+</button></div>
      ${nudge ? `<div class="nudge">${nudge}</div>` : ''}
      <div class="small muted" style="margin-top:6px">On top of ${m2(mins)} in minimums${live().some(d => d.bnpl) ? ' and pay-later instalments' : ''}. Paid-off debts roll their payment into the next one.</div></div>
      <div class="seg" role="group" aria-label="How to pay" style="margin-bottom:6px">${R.map(x => `<button class="${s.plan.strat === x.k ? 'on' : ''}" aria-pressed="${s.plan.strat === x.k}" onclick="A.strat('${x.k}')">${STRAT[x.k]}</button>`).join('')}</div>
      <div class="small muted" style="margin:0 4px 12px">${STRAT_WHY[cur.k]}${cur.r.never ? ' <b>Not cleared at this rate: raise the extra.</b>' : ''}</div>`;
    if (promos.length) h += `<div class="card warn"><h2>Promo rate ending</h2>${promos.map(x => `<div class="small">${esc(x.d.name)}: the ${fmtApr(x.d.promoApr)}% rate ends <b>${fmtIso(x.d.promoEnd)}</b>, but this plan pays it off ${cur.r.paidOff[x.d.id] ? 'in ' + fmtM(cur.r.paidOff[x.d.id].y, cur.r.paidOff[x.d.id].m) : 'later'}. To clear it in time, pay about <b>${m2(x.p.perMonth)} a month</b> (${plural(x.p.months, 'month')}), or put it first in Your order.</div>`).join('')}</div>`;
    h += `<div class="grid2"><div>
      <div class="card"><h2>Total debt over time <span class="pill good">${saved}</span></h2>${planChart(cur, minOnly)}
      <div class="lg2"><span><i></i>${STRAT[cur.k]}</span><span><i class="dash"></i>Minimums only</span></div></div>
      <div class="card ordl"><h2>${cur.k === 'custom' ? 'Your order: who gets paid off when' : 'Who gets paid off when'} ${cur.k === 'custom' ? '<span class="tiny muted" style="font-weight:400">use the arrows<span class="hide-phone"> or drag</span></span>' : ''}</h2>
      ${cur.r.order.filter(id => debtById(id)).map((id, pos) => { const d = debtById(id), po = cur.r.paidOff[id];
        return `<div class="oi" ${cur.k === 'custom' ? `draggable="true" ondragstart="A.dragStart(${pos})" ondragover="event.preventDefault()" ondrop="A.drop(${pos})"` : ''}><span class="nn" style="background:var(--t-${GROUP(d)})">${pos + 1}</span><span class="on">${esc(d.name)}<span class="tiny muted num" style="display:block;font-weight:400">${fmtApr(d.apr)}% · ${m2(d.balance)}</span></span><span class="ow">${po ? fmtM(po.y, po.m) : 'not at this rate'}</span>
        ${cur.k === 'custom' ? `<span class="nowrap"><button class="mv" aria-label="Move ${esc(d.name)} up" onclick="A.mv(${pos},-1)">↑</button> <button class="mv" aria-label="Move ${esc(d.name)} down" onclick="A.mv(${pos},1)">↓</button></span>` : ''}</div>`; }).join('')}
      ${cur.k !== 'custom' ? '<div class="tiny muted" style="margin-top:6px">Want a different order? Choose "Your order".</div>' : ''}</div></div><div>
      <div class="card"><h2>Interest you'll pay</h2><div class="cmp-wrap" style="display:grid;gap:12px">
      ${cmpRow('Minimums only', minOnly, 'var(--grey)', false)}${R.map(x => cmpRow(STRAT[x.k], x.r, 'var(--pri2)', x.k === cur.k)).join('')}</div>
      <div class="tiny muted" style="margin-top:10px">Total interest until debt-free. Grey = paying only the minimums.</div></div>
      <div class="card"><h2>One-time extra payments</h2>
      ${s.plan.lumps.slice().sort((a, b) => a.ym < b.ym ? -1 : 1).map(l => `<div class="row small"><span>${esc(l.label || 'Extra')} · ${fmtYM(l.ym)}${l.ym < E.ymOf(T()) ? ' <span class="muted">(past)</span>' : ''}</span><span class="num">${m2(l.amount)} <button class="x" aria-label="Remove ${esc(l.label || 'Extra')}" onclick="A.rmLump('${l.id}')">×</button></span></div>`).join('') || '<div class="small muted">A tax refund or a bonus you plan to put on your debt.</div>'}
      <button class="btn ghost block" style="margin-top:8px" onclick="A.open('lump',{F:{ym:'${E.ymOf(T())}'}})">+ Add one-time extra</button></div>
      <div class="card"><h2>Payoff calendar <button class="link" onclick="A.go('calendar')">Open</button></h2>
      <div class="small muted">Every payment by date, and the month each debt is paid off.</div></div>
      <div class="tiny muted">A planning aid with your numbers. Real lenders may round interest differently.</div></div></div>`;
    return h;
  }

  /* ---------------- Payoff calendar ---------------- */
  function scrCalendar() {
    const t = T(), td = E.ymd(t), M = E.ymAdd(td.y, td.m, ui.calOff);
    const a = E.mk(M.y, M.m, 1), z = E.mk(M.y, M.m, 31), pl = planNow();
    const ev = {}; const add = (d, txt, cls) => { (ev[d] = ev[d] || []).push([txt, cls]); };
    if (s.pay.amount > 0) E.paydays(s.pay, a, z).forEach(d => add(d, 'Payday', 'pd'));
    s.bills.forEach(b => E.dueDates(b, a, z).forEach(d => add(d, b.name, b.debtId ? 'debt' : '')));
    s.debts.forEach(d => {
      if (s.bills.some(b => b.debtId === d.id)) return;
      const po = pl && pl.paidOff[d.id];
      E.debtPayments(d, a, z, s).forEach(p => { if (p.paid || !po || E.ymIndex(M.y, M.m) <= E.ymIndex(po.y, po.m)) add(p.due, d.name, 'debt'); });
    });
    const first = E.dow(a), cells = [];
    for (let i = 0; i < first; i++) cells.push('<div class="d blank"></div>');
    for (let d = a; d <= z; d++) {
      const e = ev[d] || [];
      cells.push(`<div class="d ${d === t ? 'today' : ''} ${e.some(x => x[1] === 'pd') ? 'pay' : ''}"><span class="n">${E.ymd(d).d}</span>${e.map(x => `<span class="dot ${x[1]}" title="${esc(x[0])}"><span class="lg">${esc(x[0])}</span><span class="sh">${esc(short(x[0]))}</span></span>`).join('')}</div>`);
    }
    let tl = '';
    if (pl) {
      const items = Object.entries(pl.paidOff).filter(([, p]) => p).sort((x, y) => x[1].k - y[1].k);
      tl = `<div class="card timeline"><h2>Paid-off dates</h2>
        ${items.map(([id, p]) => `<div class="row"><span>${esc((debtById(id) || {}).name)}</span><span class="when">${fmtM(p.y, p.m)}</span></div>`).join('')}
        <div class="row total"><span>Debt-free</span><span class="when">${pl.never ? 'not at this rate' : fmtM(pl.end.y, pl.end.m)}</span></div></div>`;
    }
    return header('Payoff calendar', 'Payments by day, payoff dates by month') + `<div class="grid2"><div>
      <div class="card"><h2>${MONTH[M.m - 1]} ${M.y} <span class="nowrap noprint"><button class="mv" aria-label="Previous month" onclick="A.calOff(-1)">‹</button> <button class="mv" aria-label="Next month" onclick="A.calOff(1)">›</button></span></h2>
      <div class="cal">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(x => `<div class="dow">${x}</div>`).join('')}${cells.join('')}</div>
      <div class="legend"><span><i style="background:var(--goodInk)"></i>Payday</span><span><i style="background:var(--acc)"></i>Debt payment</span><span><i style="background:var(--pri2)"></i>Bill</span></div></div></div><div>
      ${tl}<button class="btn ghost block noprint" onclick="A.print()">Print this calendar</button>
      <button class="btn ghost block noprint" style="margin-top:8px" onclick="A.go('plan')">Back to Plan</button></div></div>`;
  }
  const short = n => { const w = String(n).replace(/\(.*?\)/g, '').trim().split(/\s+/)[0]; return w.length > 6 ? w.slice(0, 5) + '.' : w; };

  /* ---------------- Progress ---------------- */
  function scrProgress() {
    const pl = planNow();
    const orig = S.origTotal(s), total = S.totalDebt(s), paid = Math.max(0, orig - total), pct = orig > 0 ? Math.round(paid / orig * 100) : 0;
    if (!s.debts.length) return header('Progress', 'Your debt, going down') + `<div class="card small">Add your debts to see your progress. <button class="btn" style="margin-top:10px" onclick="A.go('debts')">Go to Debts</button></div>`;
    const t = E.ymd(T());
    const monthAt = frac => { if (!pl) return null; const k = pl.curve.findIndex(v => v <= orig * (1 - frac) + 0.005); if (k < 0) return null; const m = E.ymAdd(t.y, t.m, k); return fmtM(m.y, m.m); };
    const ms = [25, 50, 75].map(m => `<div class="row"><span>${m}% paid off</span>${pct >= m ? '<span class="pill good">done</span>' : `<span class="pill">${monthAt(m / 100) ? 'about ' + monthAt(m / 100) : 'not at this rate'}</span>`}</div>`);
    const each = s.debts.map(d => { const po = pl && pl.paidOff[d.id]; return { d, done: !(d.balance > 0.005), k: po ? po.k : 1e6, when: po ? fmtM(po.y, po.m) : null }; }).sort((a, b) => (a.done ? -1 : a.k) - (b.done ? -1 : b.k));
    // chart: history (solid) + plan (dashed)
    const phone = window.innerWidth < 900;
    const hist = Object.entries(s.history).filter(([k]) => k <= E.ymOf(T())).sort((a, b) => a[0] < b[0] ? -1 : 1);
    if (!hist.length || hist[hist.length - 1][0] !== E.ymOf(T())) hist.push([E.ymOf(T()), total]);
    hist[hist.length - 1][1] = total;
    const proj = pl ? [total, ...pl.curve.slice(1)] : [total];
    const W = phone ? 360 : 640, H = phone ? 230 : 210, P = phone ? 34 : 40;
    const n = Math.max(1, hist.length - 1 + proj.length - 1), max = Math.max(orig, ...hist.map(x => x[1]), 1);
    const x = i => P + i * (W - P - 12) / n, y = v => H - 26 - (v / max) * (H - 40);
    const hp = hist.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v[1]).toFixed(1)}`).join('');
    const pp = proj.map((v, i) => `${i ? 'L' : 'M'}${x(hist.length - 1 + i).toFixed(1)},${y(v).toFixed(1)}`).join('');
    const yr = String(t.y);
    const paidYear = s.payments.filter(p => p.date.startsWith(yr)).reduce((u, p) => u + p.amount, 0);
    const extraYear = s.payments.filter(p => p.date.startsWith(yr) && p.kind !== 'min').reduce((u, p) => u + p.amount, 0);
    const kfmt = v => v >= 1000 ? s.look.cur + Math.round(v / 1000) + 'k' : s.look.cur + Math.round(v);
    return header('Progress', `${pct}% paid off since you started`) + `<div class="grid2"><div>
      <div class="card hero"><div class="label">Paid off so far</div><div class="big num" style="font-size:44px">${money(paid)}</div>
      <div class="small muted">of ${money(orig)} · ${money(total)} to go</div>
      <div style="margin:14px 4px 0"><div class="bar" style="height:14px" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Paid off"><i style="width:${pct}%"></i></div>
      <div class="row tiny muted marks" style="border:0;padding-top:4px">${['Start', '25%', '50%', '75%', 'Debt-free'].map(z => `<span>${z}</span>`).join('')}</div></div></div>
      <div class="card"><h2>Milestones</h2>${ms.join('')}
      ${each.map(e => `<div class="row"><span>${esc(e.d.name)} paid off</span><span class="pill ${e.done ? 'good' : ''}">${e.done ? 'done' : e.when || 'not at this rate'}</span></div>`).join('')}
      <div class="row total"><span>Debt-free</span><span class="pill ${total <= 0.005 ? 'good' : ''}">${total <= 0.005 ? 'done' : pl && !pl.never ? fmtM(pl.end.y, pl.end.m) : 'not at this rate'}</span></div></div></div><div>
      <div class="card"><h2>Total debt over time</h2>
      <svg class="chart ${phone ? 'phone' : ''}" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Total debt: ${money(total)} now${pl && !pl.never ? ', debt-free ' + fmtM(pl.end.y, pl.end.m) : ''}">
        ${[0, .5, 1].map(f => `<line x1="${P}" x2="${W - 12}" y1="${y(max * f)}" y2="${y(max * f)}" stroke="var(--line)" stroke-width="1"/><text x="2" y="${y(max * f) + 4}">${kfmt(max * f)}</text>`).join('')}
        ${pl ? `<path d="${pp}" fill="none" stroke="var(--pri2)" stroke-width="2.5" stroke-dasharray="6 5"/>` : ''}
        <path d="${hp}" fill="none" stroke="var(--acc)" stroke-width="3.5"/>
        <circle cx="${x(hist.length - 1)}" cy="${y(total)}" r="5" fill="var(--acc)"/>
        <text x="${P}" y="${H - 6}">${fmtYM(hist[0][0])}</text>${hist.length > 1 ? `<text x="${x(hist.length - 1)}" y="${H - 6}" text-anchor="middle">Today</text>` : ''}${pl && !pl.never ? `<text x="${W - 12}" y="${H - 6}" text-anchor="end">${fmtM(pl.end.y, pl.end.m)}</text>` : ''}
      </svg>
      <div class="legend"><span><i style="background:var(--acc)"></i>Your balances</span><span><i style="background:var(--pri2)"></i>Your plan</span></div></div>
      <div class="card"><h2>This year (${yr})</h2>
      <div class="kpis"><div><div class="label">Paid toward debt</div><div class="kpi"><div class="v num">${money(paidYear)}</div></div></div>
      <div><div class="label">Extra payments</div><div class="kpi"><div class="v num">${money(extraYear)}</div></div></div></div>
      <div class="tiny muted" style="margin-top:8px">Counts payments ticked or logged in the app.</div></div>
      <button class="btn ghost block noprint" onclick="A.go('debts')">Back to Debts</button></div></div>`;
  }

  /* ---------------- Settings ---------------- */
  function scrSettings() {
    const lb = s.lastBackupAt, old = !lb || Date.now() - Date.parse(lb) > 30 * 864e5;
    const pay = s.pay;
    return header('Settings & backup', 'Your data stays on this device') + `<div class="grid2"><div>
      <div class="card"><h2>Look</h2>
      <div class="seg">${[['light', 'Light'], ['dark', 'Dark'], ['white', 'Plain white']].map(([k, l]) => `<button class="${s.look.theme === k ? 'on' : ''}" aria-pressed="${s.look.theme === k}" onclick="A.theme('${k}')">${l}</button>`).join('')}</div>
      <div class="tiny muted" style="margin-top:6px">Plain white is high contrast, for reading in bright light or printing.</div>
      <label class="fl">Currency symbol</label>
      <div class="chips">${S.CURRENCIES.map(c => `<button class="chip ${s.look.cur === c ? 'on' : ''}" aria-pressed="${s.look.cur === c}" onclick="A.cur('${c}')">${c}</button>`).join('')}</div>
      <div class="tiny muted" style="margin-top:6px">Changes the symbol only. No conversion.</div></div>
      <div class="card"><h2>Pay <button class="link" onclick="A.editPay()">Change</button></h2>
      <div class="row"><span>How often</span><span>${E.PAY_LABEL[pay.freq]}${pay.freq === 'semimonthly' ? ` (${dueDay(pay.d1)} and ${dueDay(pay.d2)})` : pay.freq === 'monthly' ? ` (${dueDay(pay.d1)})` : ''}</span></div>
      <div class="row"><span>Take-home per check</span><span class="num">${pay.amount > 0 ? m2(pay.amount) : 'not set'}</span></div>
      ${E.STEP[pay.freq] ? `<div class="row"><span>Next payday</span><span>${fmtDW(E.checkAt(pay, T()).next)}</span></div>` : ''}
      <div class="row"><span>My pay changes each check</span><button class="switch ${pay.variable ? 'on' : ''}" role="switch" aria-checked="${pay.variable}" aria-label="My pay changes each check" onclick="A.toggleVariable()"><i></i></button></div>
      <div class="row"><span>Save each check</span><span class="num">${m2(pay.save || 0)}</span></div>
      <div class="tiny muted" style="margin-top:6px">Turn on "changes each check" for hourly or variable pay: on payday the app asks how much came in.</div></div>
      </div><div>
      <div class="card"><h2>Backup</h2>
      <div class="row"><span>Saved</span><span class="pill good"><span class="savedago">${rel(s.savedAt)}</span> · this device</span></div>
      <div class="row"><span>Last backup file</span><span class="pill ${old ? 'amber' : 'good'}">${lb ? `${fmtD(E.dn(lb.slice(0, 10)))} · ${rel(lb)}` : 'never'}</span></div>
      <div class="btnrow" style="margin-top:10px"><button class="btn" onclick="A.backup()">Download backup</button><label class="btn ghost filebtn">Restore<input type="file" accept=".json,application/json" onchange="A.restore(this)"></label></div>
      <button class="btn ghost block" style="margin-top:8px" onclick="A.csv()">Export CSV (for Excel or Sheets)</button>
      <div class="tiny muted" style="margin-top:8px">The app saves every change by itself, on this device. A backup file is your copy if the phone is lost or the browser is cleared. It reminds you once a month.</div></div>
      <div class="card"><h2>Phone and computer</h2><div class="small">No account and no bank link. To move your data, download a backup on one device and restore it on the other. Automatic sync is not in this version.</div></div>
      <div class="card"><h2>Start fresh</h2><div class="btnrow">
      ${s.sample ? '<button class="btn ghost" onclick="A.clearSample()">Clear sample data</button>' : '<button class="btn ghost" onclick="A.eraseAll()">Erase all my data</button>'}
      <button class="btn ghost" onclick="A.setupStart()">Run setup again</button></div>
      <div class="tiny muted" style="margin-top:8px">v${S.VERSION}${DEMO ? ' · demo' : ''} · free updates arrive by themselves. Includes the Debt Payoff spreadsheet (Excel + Google Sheets).</div>
      ${DEMO ? `<a class="btn amber block" style="margin-top:10px;text-align:center;text-decoration:none" href="${SHOP_URL}" target="_blank" rel="noopener">Get the full app</a>` : ''}</div>
      </div></div>`;
  }

  /* ---------------- sheets (dialogs) ---------------- */
  const fv = k => esc(ui.F[k] == null ? '' : ui.F[k]);
  const inp = (k, label, ph, type, extra) => `<label class="fl" for="f_${k}">${label}</label><input class="field wide" id="f_${k}" ${type ? `type="${type}"` : ''} placeholder="${ph || ''}" value="${fv(k)}" oninput="A.F('${k}',this.value)" ${extra || ''}>`;
  const chips = (k, opts, onPick) => `<div class="chips" role="radiogroup">${opts.map(([v, l]) => `<button type="button" role="radio" aria-checked="${ui.F[k] === v}" class="chip ${ui.F[k] === v ? 'on' : ''}" onclick="A.pick('${k}','${v}'${onPick ? ',1' : ''})">${l}</button>`).join('')}</div>`;
  const errBox = () => ui.sheet && ui.sheet.err ? `<div class="err" role="alert">${esc(ui.sheet.err)}</div>` : '';

  function billFields() {
    const F = ui.F, o = F.often;
    const needsFirst = ['weekly', 'biweekly', 'quarterly', 'semiannual', 'yearly', 'once'].includes(o);
    return `${inp('name', 'Name', 'e.g. Gym', '', 'autofocus autocomplete="off"')}
        ${inp('amount', 'Amount', 'e.g. 35.00', '', 'inputmode="decimal"')}
        <label class="fl">How often</label>${chips('often', E.BILL_OFTEN.map(k => [k, E.OFTEN_LABEL[k]]), 1)}
        ${o === 'monthly' || o === 'semimonthly' ? inp('day', o === 'semimonthly' ? 'First due day' : 'Due day', 'e.g. 15', '', 'inputmode="numeric"') : ''}
        ${o === 'semimonthly' ? inp('day2', 'Second due day', 'e.g. 31', '', 'inputmode="numeric"') : ''}
        ${o === 'monthly' || o === 'semimonthly' ? '<div class="hint">Day 31 means the last day of a short month.</div>' : ''}
        ${needsFirst ? inp('first', o === 'once' ? 'Date' : 'First due date', '', 'date') + `<div class="hint">${o === 'once' ? 'The day it is due.' : 'The next time it is due. The app repeats it from there.'}</div>` : ''}
        ${o !== 'once' ? inp('ends', 'Ends (optional)', '', 'date') : ''}
        <label class="fl">Pay it from</label><div class="seg"><button type="button" class="${!F.before ? 'on' : ''}" onclick="A.pick('before',false,1)">The check before it's due</button><button type="button" class="${F.before ? 'on' : ''}" onclick="A.pick('before',true,1)">One check earlier</button></div>
        ${E.CYCLE[o] ? `<label class="fl checkline"><input type="checkbox" ${F.setAside ? 'checked' : ''} onchange="A.F('setAside',this.checked)"> Set a little aside from each paycheck (recommended for big bills)</label>` : ''}
        ${s.debts.length ? `<label class="fl" for="f_debt">This is a debt payment (optional)</label><select class="field wide" id="f_debt" onchange="A.F('debtId',this.value)"><option value="">No, a regular bill</option>${s.debts.map(d => `<option value="${d.id}" ${F.debtId === d.id ? 'selected' : ''}>Pays ${esc(d.name)}</option>`).join('')}</select><div class="hint">Linked: ticking it lowers that debt's balance, and it stands in for the debt's own minimum line.</div>` : ''}`;
  }
  function addSpendBody() {
    const F = ui.F, pp = S.parseSpend(F.amount || '');
    return `<label class="fl" for="f_amount">Amount</label>
      <input class="field wide amtf num" id="f_amount" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${fv('amount')}" oninput="A.spendIn(this.value)" ${F.other && F.amount ? '' : 'autofocus'}>
      <div class="fl" id="whatLbl">What was it?</div>
      <div class="qchips" role="radiogroup" aria-labelledby="whatLbl">${QUICK.map(([w, ic]) => `<button type="button" role="radio" aria-checked="${F.what === w && !F.other}" class="qc ${F.what === w && !F.other ? 'on' : ''}" onclick="A.pickWhat('${w}')">${IC[ic]}${w}</button>`).join('')}<button type="button" role="radio" aria-checked="${!!F.other}" class="qc ${F.other ? 'on' : ''}" onclick="A.pickWhat('')">Other…</button></div>
      ${F.other ? inp('what', 'What was it? (a word or two)', 'e.g. Haircut', '', `autocomplete="off" ${F.amount ? 'autofocus' : ''}`) : ''}
      <button class="btn cta block" id="spendGo" onclick="A.saveSpend()">${spendCta()}</button>
      <div class="hint ctr" id="spendHint">${spendHint()}</div>`;
  }
  function spendCta() { const p = S.parseSpend(ui.F.amount || ''); return p ? `Log ${m2(p.amount)}${ui.F.what ? ' ' + esc(String(ui.F.what).toLowerCase()) : ''}` : 'Log spend'; }
  function spendHint() {
    const p = S.parseSpend(ui.F.amount || ''); if (!p || !(s.pay.amount > 0)) return '';
    s.spends.push({ id: '_try', date: E.iso(T()), what: 'x', amount: p.amount });
    try { return `Safe to spend today becomes ${money(E.today(s, T()).perDay)} / day`; } finally { s.spends.pop(); }
  }
  function addPayBody() {
    const F = ui.F, ds = s.debts.filter(d => d.balance > 0.005);
    if (!ds.length) return `<div class="small muted" style="margin:12px 0">No debts to pay right now. Add a debt first.</div><button class="btn block" onclick="A.go('debts')">Go to Debts</button>`;
    return `<label class="fl" for="f_debtId">Which debt?</label><select class="field wide" id="f_debtId" onchange="A.addDebtPick(this.value)">${ds.map(d => `<option value="${d.id}" ${F.debtId === d.id ? 'selected' : ''}>${esc(d.name)} · ${m2(d.balance)}</option>`).join('')}</select>
      ${inp('amount', 'Amount paid', 'e.g. 100', '', 'inputmode="decimal" autofocus')}${inp('date', 'Date', '', 'date')}
      <label class="fl checkline"><input type="checkbox" ${F.extra ? 'checked' : ''} onchange="A.F('extra',this.checked)"> This is an extra payment (on top of the minimum)</label>
      <div class="hint">The balance goes down by this amount, and the debt-free date updates.</div>
      <button class="btn cta block" onclick="A.saveAddPayment()">Log payment</button>`;
  }
  function addDefaults(k) {
    if (k === 'bill') return { often: 'monthly', setAside: true, before: false };
    if (k === 'debt') { const d = s.debts.find(x => x.balance > 0.005); return d ? { debtId: d.id, amount: String(d.bnpl ? d.bnpl.each : Math.min(d.min, d.balance)), date: E.iso(T()), extra: false } : {}; }
    return { what: '', amount: '', other: false };
  }

  /* ---------------- catch-up sheet (v1.1) ---------------- */
  const cuInput = () => ({ balance: ui.F.balance, unpaid: ui.F.unpaid, off: ui.F.off, payLate: ui.F.payLate });
  const billName = l => esc(l.name.replace(/ minimum$/, ''));
  function catchResult(p, c) {
    const short = c.ok && c.left < 0, can = short ? (ui.F.off.save ? 0 : p.save) + (ui.F.off.extra ? 0 : p.extra) : 0;
    const what = [!ui.F.off.save && p.save ? 'savings' : '', !ui.F.off.extra && p.extra ? 'extra debt' : ''].filter(Boolean).join(' and ');
    return `<div class="cu-res ${short ? 'short' : ''}"><div><div class="label">Safe to spend today</div><div class="v num">${c.ok ? money(c.perDay) + '<small> / day</small>' : '–'}</div></div>
      <div class="small num" style="text-align:right">${!c.ok ? 'Type your balance<br>to see your number' : short ? `<b>${m2(-c.left)} short</b><br>until ${fmtD(p.cur.next)}` : `<b>${m2(c.left)}</b> for ${plural(p.days, 'day')},<br>until payday ${fmtDW(p.cur.next)}`}</div></div>
      ${can > 0 ? `<button class="btn ghost block" id="cuSkip" style="margin-top:8px" onclick="A.catchSkip()">Skip ${what} (+${m2(can)})</button>` : ''}`;
  }
  function catchSheet() {
    const p = ui.sheet.p, F = ui.F, c = S.catchSum(p, cuInput()), day = l => l.due === p.t ? 'due today' : `${l.due < p.t ? 'was due' : 'due'} ${fmtDW(l.due)}`;
    const isDebt = l => l.kind === 'debt' || (l.bill && l.bill.debtId), pay = fmtD(p.cur.next);
    const sw = (k, name, sub, amt) => amt > 0 ? `<div class="row"><div class="l"><div>${name}</div><div class="tiny muted">${sub}</div></div><div class="r" style="display:flex;gap:10px;align-items:center"><span class="num ${F.off[k] ? 'done' : ''}">${m2(amt)}</span><button class="switch ${F.off[k] ? '' : 'on'}" id="cu-${k}" role="switch" aria-checked="${!F.off[k]}" aria-label="Keep aside: ${name}" onclick="A.catchOff('${k}')"><i></i></button></div></div>` : '';
    const row = l => `<div class="row"><div class="l"><div>${billName(l)}${l.late ? ' <span class="pill amber">late</span>' : ''}${isDebt(l) ? ' <span class="pill amber">debt</span>' : ''}</div><div class="tiny muted">${day(l)}</div></div><div class="r num">${m2(l.amount)}</div></div>`;
    const n = p.past.length, allPaid = c.paidN === n;
    return `<h3 style="margin-bottom:2px">${p.away ? 'Welcome back' : 'Use my bank balance'}</h3>
      <div class="small muted">${p.away ? 'No need to fill in the days you missed. Start again from today.' : 'Your number starts fresh from today. Spends you logged are already in your balance.'}</div>${errBox()}
      <label class="fl" for="cuBal">What's in your bank account right now?</label>
      <div class="cu-amt"><span aria-hidden="true">${s.look.cur}</span><input class="field wide amtf num" id="cuBal" style="padding-left:${s.look.cur.length > 1 ? 62 : 38}px" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(F.balance || '')}" oninput="A.catchBal(this.value)" onkeydown="if(event.key==='Enter')A.catchSave()" autofocus></div>
      <div class="hint">The account you spend from. Use the "available" balance if your bank shows one.</div>
      ${p.askPay ? `<div class="fl" id="cuPayL">Is your ${fmtD(p.cur.start)} pay in this balance?</div><div class="seg" role="group" aria-labelledby="cuPayL">${[[false, 'Yes'], [true, 'Not yet']].map(([v, l]) => `<button type="button" id="cuPay${v ? 1 : 0}" class="${F.payLate === v ? 'on' : ''}" aria-pressed="${F.payLate === v}" onclick="A.catchPay(${v})">${l}</button>`).join('')}</div>${F.payLate ? `<div class="hint">Your usual ${m2(p.usualPay)} is added to the sum.</div>` : ''}` : ''}
      <div class="cu-rows">${n ? `<button type="button" class="cu-row" id="cuA" aria-expanded="${F.openA}" onclick="A.catchFold('openA')"><span class="tick ${c.paidN ? 'on' : ''}" aria-hidden="true">${c.paidN ? IC.check : ''}</span><span class="g"><b>${allPaid ? `${plural(n, 'bill')} came due. Counted as paid` : `${c.paidN} of ${plural(n, 'bill')} counted as paid`}</b><small>Not right? Tap to change</small></span><b class="num">${m2(c.paidSum)}</b><span class="chev ${F.openA ? 'o' : ''}" aria-hidden="true">›</span></button>
      ${F.openA ? `<div class="cu-in">${p.past.map(({ l }, i) => { const on = !F.unpaid.includes(l.key); return `<div class="row"><div class="l" style="display:flex;gap:10px;align-items:center"><button type="button" class="tick ${on ? 'on' : ''}" id="cuT${i}" aria-pressed="${on}" aria-label="Paid: ${esc(l.name)}, ${fmtDW(l.due)}" onclick="A.catchTick(${i})">${on ? IC.check : ''}</button><div><div>${billName(l)}${isDebt(l) ? ' <span class="pill amber">debt</span>' : ''}</div><div class="tiny muted">${on ? '' : 'not paid yet · '}${day(l)}</div></div></div><div class="r num">${m2(l.amount)}</div></div>`; }).join('')}
        ${p.past.some(x => isDebt(x.l)) ? '<div class="hint" style="padding-bottom:4px">A debt payment counted as paid lowers that debt\'s balance too.</div>' : ''}</div>` : ''}` : ''}
      <button type="button" class="cu-row" id="cuB" aria-expanded="${F.openB}" onclick="A.catchFold('openB')"><span class="cu-ic" aria-hidden="true">−</span><span class="g"><b>Kept aside until payday, <span class="nowrap">${pay}</span></b><small>Bills still to come and your plans</small></span><b class="num">${m2(c.held)}</b><span class="chev ${F.openB ? 'o' : ''}" aria-hidden="true">›</span></button>
      ${F.openB ? `<div class="cu-in">${c.late.map(row).join('')}${c.coming.map(row).join('')}
        ${sw('pot', 'Big bills', esc(s.bills.filter(E.isSetAside).map(b => b.name).join(', ')) + ': saved so far', p.pot)}${sw('save', 'Savings', 'your plan for this paycheck', p.save)}${sw('extra', 'Extra debt payment', 'your plan for this paycheck', p.extra)}
        ${p.pot || p.save || p.extra ? '<div class="hint" style="padding-bottom:4px">Switch one off if you already moved the money, or want to skip it this time.</div>' : c.late.length + c.coming.length ? '' : '<div class="small muted" style="padding:8px 0">Nothing to keep aside.</div>'}</div>` : ''}</div>
      ${p.long ? '<div class="hint" style="margin-bottom:8px">Away for over a month? After this, check your debt balances against your latest statements (Debts, then Update balance).</div>' : ''}
      <div id="cuRes" aria-live="polite">${catchResult(p, c)}</div>
      <button class="btn block cta" id="cuGo" style="margin-top:10px" ${c.ok ? '' : 'disabled'} onclick="A.catchSave()">Start from here</button>`;
  }
  /** Redraw the open catch-up sheet without losing the scroll place or the focus. */
  function catchDraw() {
    const box = document.querySelector('#sheet .sheet'), top = box ? box.scrollTop : 0, id = (document.activeElement || {}).id;
    ui.sheet.noFocus = true; renderSheet();
    const b2 = document.querySelector('#sheet .sheet'); if (b2) b2.scrollTop = top;
    const f = (id && document.getElementById(id)) || document.getElementById('cuGo'); if (f) f.focus({ preventScroll: true });
  }
  const SHEETS = {
    catchup: catchSheet,
    bill() {
      return `<h3>${ui.sheet.id ? 'Edit bill' : 'Add a bill'}</h3><div class="small muted">Blue boxes are for you to fill in.</div>${errBox()}
        ${billFields()}
        <div class="btnrow" style="margin-top:18px">${ui.sheet.id ? '<button class="btn ghost" onclick="A.delBill()">Delete</button>' : ''}<button class="btn ghost" onclick="A.close()">Cancel</button><button class="btn" onclick="A.saveBill()">Save bill</button></div>`;
    },
    add() {
      const k = ui.sheet.kind, F = ui.F;
      const body = k === 'spend' ? addSpendBody() : k === 'bill'
        ? `<div class="small muted" style="margin-top:8px">Blue boxes are for you to fill in.</div>${billFields()}<div class="btnrow" style="margin-top:18px"><button class="btn ghost" onclick="A.close()">Cancel</button><button class="btn" onclick="A.saveBill()">Save bill</button></div>`
        : addPayBody();
      return `<h3>Add</h3><div class="seg" role="group" aria-label="What to add">${[['spend', 'Spend'], ['bill', 'Bill'], ['debt', 'Debt payment']].map(([v, l]) => `<button type="button" class="${k === v ? 'on' : ''}" aria-pressed="${k === v}" onclick="A.addKind('${v}')">${l}</button>`).join('')}</div>${errBox()}${body}`;
    },
    debt() {
      const d = debtById(ui.sheet.id); if (!d) return '';
      const pl = planNow(), po = pl && pl.paidOff[d.id], ps = pl && E.promoStatus(d, pl, T());
      const pays = s.payments.filter(p => p.debtId === d.id).sort((a, b) => a.date < b.date ? 1 : -1);
      const sched = d.bnpl ? E.debtPayments(d, -1e7, 1e7, s) : [];
      return `<div class="tiny muted">${S.DEBT_TYPES[d.type] || 'Other'}</div><h3>${esc(d.name)}</h3>
        <div class="kpis" style="margin:12px 0"><div class="card kpi" style="margin:0"><div class="label">Balance</div><div class="v num">${m2(d.balance)}</div></div>
        <div class="card kpi" style="margin:0"><div class="label">Paid off</div><div class="v">${!(d.balance > 0.005) ? '✓ done' : po ? fmtM(po.y, po.m) : '–'}</div></div>
        <div class="card kpi" style="margin:0"><div class="label">Interest paid</div><div class="v num">${m2(d.intPaid || 0)}</div></div>
        <div class="card kpi" style="margin:0"><div class="label">Interest to come</div><div class="v num">${m2(pl ? pl.intEach[d.id] || 0 : 0)}</div></div></div>
        ${ps && !ps.ended && !ps.ok ? `<div class="card warn small">The ${fmtApr(d.promoApr)}% promo ends <b>${fmtIso(d.promoEnd)}</b> and this plan doesn't clear it by then. Pay about <b>${m2(ps.perMonth)} a month</b> to clear it in time.</div>` : ''}
        ${ps && ps.ended ? `<div class="card small">The promo rate ended ${fmtIso(d.promoEnd)}; the plan uses ${fmtApr(d.apr)}% now.</div>` : ''}
        <div class="btnrow"><button class="btn" onclick="A.open('pay',{id:'${d.id}',kind:'min',F:{amount:'${d.bnpl ? d.bnpl.each : Math.min(d.min, d.balance)}',date:'${E.iso(T())}'}})">Log a payment</button><button class="btn amber" onclick="A.open('pay',{id:'${d.id}',kind:'extra',F:{date:'${E.iso(T())}'}})">+ Extra payment</button></div>
        <div class="btnrow" style="margin-top:8px"><button class="btn ghost" onclick="A.open('balance',{id:'${d.id}',F:{amount:'${d.balance}'}})">Update balance</button><button class="btn ghost" onclick="A.editDebt('${d.id}')">Edit</button></div>
        ${d.bnpl ? `<h2 class="sh2">Instalments</h2>${sched.map(p => `<div class="row small num"><span>${p.paid ? '✓ ' : ''}${fmtDW(p.due)}</span><span>${m2(p.amount)}</span></div>`).join('') || '<div class="small muted">None left.</div>'}` : ''}
        <h2 class="sh2">Payments</h2>
        ${pays.length ? pays.slice(0, 30).map(p => `<div class="row small num"><span>${fmtIso(p.date)} · ${{ min: 'Payment', extra: 'Extra payment', leftover: 'Leftover to debt' }[p.kind] || 'Payment'}${p.key ? ' (ticked)' : ''}</span><span>${m2(p.shown != null ? p.shown : p.amount)} <button class="x" aria-label="Remove payment" onclick="A.rmPayment('${p.id}')">×</button></span></div>`).join('') : '<div class="small muted">No payments logged yet. Tick it on Today or Bills, or use Log a payment.</div>'}
        <h2 class="sh2">Details</h2>
        <div class="row small"><span>APR</span><span>${fmtApr(d.apr)}%</span></div>
        ${d.bnpl ? `<div class="row small"><span>Instalments</span><span>${m2(d.bnpl.each)} ${E.OFTEN_LABEL[d.bnpl.freq].toLowerCase()}, ${d.bnpl.n} in all</span></div>` : `<div class="row small"><span>Minimum</span><span>${m2(d.min)} a month, due the ${dueDay(d.due || 1)}</span></div>`}
        ${d.limit ? `<div class="row small"><span>Credit limit</span><span>${m2(d.limit)}</span></div>` : ''}
        ${d.type !== 'bnpl' ? `<div class="row small"><span>Promo rate ends</span><span class="${d.promoEnd ? '' : 'muted'}">${d.promoEnd ? `${fmtApr(d.promoApr)}% until ${fmtIso(d.promoEnd)}` : 'not set'}</span></div>` : ''}
        ${d.startDate ? `<div class="row small"><span>Starts</span><span>${fmtIso(d.startDate)}</span></div>` : ''}
        <div class="row small"><span>Starting balance</span><span>${m2(d.orig)}</span></div>
        <div class="btnrow" style="margin-top:16px"><button class="btn ghost" onclick="A.close()">Close</button></div>`;
    },
    debtForm() {
      const F = ui.F, ty = F.type, bnpl = ty === 'bnpl';
      return `<h3>${ui.sheet.id ? 'Edit debt' : 'Add a debt'}</h3><div class="small muted">Balance, interest rate and minimum: your statement has all three.</div>${errBox()}
        ${inp('name', 'Name', 'e.g. Visa card', '', 'autofocus autocomplete="off"')}
        <label class="fl">Type</label>${chips('type', Object.entries(S.DEBT_TYPES), 1)}
        ${inp('balance', bnpl ? 'Still to pay' : 'Balance now', 'e.g. 3,240', '', 'inputmode="decimal"')}
        ${bnpl ? `${inp('each', 'Each payment', 'e.g. 60', '', 'inputmode="decimal"')}${inp('n', 'Number of payments in all', 'e.g. 4', '', 'inputmode="numeric"')}
          <label class="fl">How often</label>${chips('bfreq', [['weekly', 'Weekly'], ['biweekly', 'Every 2 weeks'], ['monthly', 'Monthly']], 1)}
          ${inp('first', 'First payment date', '', 'date')}<div class="hint">The date of payment 1, even if it's past. What's left is owed on the last payments.</div>`
        : `${inp('apr', 'Interest rate (APR %)', 'e.g. 24.99', '', 'inputmode="decimal"')}${inp('min', 'Minimum payment a month', 'e.g. 95', '', 'inputmode="decimal"')}${inp('due', 'Due day', 'e.g. 20', '', 'inputmode="numeric"')}
          ${ty === 'card' ? inp('limit', 'Credit limit (optional)', 'e.g. 5,000', '', 'inputmode="decimal"') + '<div class="hint">For "% of limit used".</div>' : ''}
          <label class="fl checkline"><input type="checkbox" ${F.promo ? 'checked' : ''} onchange="A.pick('promo',this.checked,1)"> It has a 0% or low-rate promo</label>
          ${F.promo ? inp('promoApr', 'Promo rate (APR %)', 'e.g. 0', '', 'inputmode="decimal"') + inp('promoEnd', 'Promo ends', '', 'date') + '<div class="hint">Until then the plan uses the promo rate; after it, the APR above. The app warns you if the plan won\'t clear it in time.</div>' : ''}
          <label class="fl">Pay it from</label><div class="seg"><button type="button" class="${!F.payBefore ? 'on' : ''}" onclick="A.pick('payBefore',false,1)">The check before it's due</button><button type="button" class="${F.payBefore ? 'on' : ''}" onclick="A.pick('payBefore',true,1)">One check earlier</button></div>`}
        <details ${F.startDate || F.orig || F.intPaid ? 'open' : ''}><summary class="fl">More (optional)</summary>
          ${inp('orig', 'Starting balance, for your progress', 'same as the balance', '', 'inputmode="decimal"')}
          ${!bnpl ? inp('intPaid', 'Interest paid so far', 'e.g. 0', '', 'inputmode="decimal"') : ''}
          ${inp('startDate', 'Starts later (a new loan)', '', 'date')}<div class="hint">Leave blank for a debt you owe now.</div></details>
        <div class="btnrow" style="margin-top:18px">${ui.sheet.id ? '<button class="btn ghost" onclick="A.delDebt()">Delete</button>' : ''}<button class="btn ghost" onclick="A.close()">Cancel</button><button class="btn" onclick="A.saveDebt()">Save debt</button></div>`;
    },
    pay() {
      const d = debtById(ui.sheet.id);
      return `<h3>${ui.sheet.kind === 'extra' ? 'Extra payment' : 'Log a payment'}</h3><div class="small muted">${esc(d.name)} · balance ${m2(d.balance)}</div>${errBox()}
        ${inp('amount', 'Amount paid', 'e.g. 100', '', 'inputmode="decimal" autofocus')}${inp('date', 'Date', '', 'date')}
        <div class="hint">The balance goes down by this amount, and the debt-free date updates.</div>
        <div class="btnrow" style="margin-top:18px"><button class="btn ghost" onclick="A.open('debt',{id:'${d.id}'})">Back</button><button class="btn" onclick="A.savePayment()">Save payment</button></div>`;
    },
    balance() {
      const d = debtById(ui.sheet.id);
      return `<h3>Update balance</h3><div class="small muted">${esc(d.name)}. Type the balance from your latest statement or the lender's app.</div>${errBox()}
        ${inp('amount', 'Balance now', '', '', 'inputmode="decimal" autofocus')}
        <div class="hint">The app adds an estimate of each month's interest by itself. Typing the real balance keeps it exact.</div>
        <div class="btnrow" style="margin-top:18px"><button class="btn ghost" onclick="A.open('debt',{id:'${d.id}'})">Back</button><button class="btn" onclick="A.saveBalance()">Save</button></div>`;
    },
    lump() {
      return `<h3>One-time extra payment</h3><div class="small muted">Money you plan to put on your debt once, like a tax refund or a bonus.</div>${errBox()}
        ${inp('label', 'What', 'e.g. Tax refund', '', 'autofocus')}${inp('ym', 'Month', '', 'month')}${inp('amount', 'Amount', 'e.g. 1,200', '', 'inputmode="decimal"')}
        <div class="btnrow" style="margin-top:18px"><button class="btn ghost" onclick="A.close()">Cancel</button><button class="btn" onclick="A.saveLump()">Add</button></div>`;
    },
    spends() {
      const v = E.today(s, T());
      return `<h3>Spent since payday</h3><div class="small muted">${fmtD(v.cur.start)} – today · ${m2(v.cur.spends.reduce((u, x) => u + x.amount, 0))}${v.cur.reset ? ` · ${m2(v.cur.spent)} since you caught up` : ''}</div>
        ${v.cur.spends.slice().reverse().map(x => `<div class="row small num"><span>${fmtD(E.dn(x.date))} · ${esc(x.what)}</span><span>${m2(x.amount)} <button class="x" aria-label="Remove" onclick="A.rmSpend('${x.id}',1)">×</button></span></div>`).join('') || '<div class="small muted">Nothing yet.</div>'}
        <div class="btnrow" style="margin-top:16px"><button class="btn ghost" onclick="A.close()">Close</button></div>`;
    },
    checkpay() {
      return `<h3>Pay for the ${fmtD(E.dn(ui.sheet.start))} check</h3>${errBox()}${inp('amount', 'What came in', '', '', 'inputmode="decimal" autofocus')}
        <div class="btnrow" style="margin-top:18px"><button class="btn ghost" onclick="A.close()">Cancel</button><button class="btn" onclick="A.saveCheckPay()">Save</button></div>`;
    },
    payForm() {
      return `<h3>Your pay</h3>${errBox()}${payFields()}
        <div class="btnrow" style="margin-top:18px"><button class="btn ghost" onclick="A.close()">Cancel</button><button class="btn" onclick="A.savePaySettings()">Save</button></div>`;
    },
    confirm() {
      return `<h3>${esc(ui.sheet.title)}</h3><div class="small">${ui.sheet.body}</div>
        <div class="btnrow" style="margin-top:18px"><button class="btn ghost" onclick="A.close()">Cancel</button><button class="btn ${ui.sheet.danger ? 'amber' : ''}" onclick="A.confirmYes()">${esc(ui.sheet.yes)}</button></div>`;
    },
  };
  function payFields() {
    const F = ui.F, f = F.freq;
    return `<label class="fl">How often</label>${chips('freq', PAY_FREQS.map(k => [k, PAY_CHIP[k]]), 1)}
      ${inp('amount', 'Take-home pay per check', 'e.g. 1,850', '', 'inputmode="decimal"')}<div class="hint">What lands in your bank, after tax.${F.variable ? ' Your usual amount: the app asks each payday.' : ''}</div>
      ${E.STEP[f] ? inp('anchor', 'Next payday', '', 'date') : ''}
      ${f === 'semimonthly' ? inp('d1', 'First payday of the month', 'e.g. 15', '', 'inputmode="numeric"') + inp('d2', 'Second payday', 'e.g. 31', '', 'inputmode="numeric"') + '<div class="hint">31 means the last day of the month.</div>' : ''}
      ${f === 'monthly' ? inp('d1', 'Payday (day of the month)', 'e.g. 1', '', 'inputmode="numeric"') + '<div class="hint">31 means the last day of the month.</div>' : ''}
      ${inp('save', 'Save each check (optional)', 'e.g. 100', '', 'inputmode="decimal"')}
      <label class="fl checkline"><input type="checkbox" ${F.variable ? 'checked' : ''} onchange="A.pick('variable',this.checked,1)"> My pay is different each check (hourly or tips)</label>`;
  }
  function readPay(F) {
    const p = { freq: F.freq, amount: num(F.amount), save: num(F.save) || 0, variable: !!F.variable, d1: Math.round(num(F.d1)) || 15, d2: Math.round(num(F.d2)) || 31, anchor: F.anchor };
    if (!(p.amount > 0)) return { err: 'Type your take-home pay per check.' };
    if (E.STEP[p.freq] && !/^\d{4}-\d{2}-\d{2}$/.test(p.anchor || '')) return { err: 'Pick your next payday.' };
    if (!E.STEP[p.freq]) { p.anchor = E.iso(T()); if (p.d1 < 1 || p.d1 > 31 || p.d2 < 1 || p.d2 > 31) return { err: 'Paydays are days 1 to 31.' }; }
    if (p.freq === 'semimonthly' && p.d1 === p.d2) return { err: 'Twice a month needs two different days.' };
    return { pay: p };
  }
  const payToF = p => ({ freq: p.freq, amount: p.amount > 0 ? String(p.amount) : '', save: p.save ? String(p.save) : '', variable: !!p.variable, d1: String(p.d1 || 15), d2: String(p.d2 || 31),
    anchor: E.STEP[p.freq] ? E.iso(E.checkAt(p, T()).next) : E.iso(nextFriday()) });
  const nextFriday = () => { const t = T(); return t + ((5 - E.dow(t) + 7) % 7 || 7); };

  function readBill(F) {
    const b = { id: ui.sheet.id || null, name: String(F.name || '').trim(), amount: E.r2(num(F.amount)), often: F.often, before: !!F.before };
    if (!b.name) return { err: 'Give the bill a name.' };
    if (!(b.amount > 0)) return { err: 'Type the amount.' };
    if (b.often === 'monthly' || b.often === 'semimonthly') { b.day = Math.round(num(F.day)); if (!(b.day >= 1 && b.day <= 31)) return { err: 'The due day is a number from 1 to 31.' }; }
    if (b.often === 'semimonthly') { b.day2 = Math.round(num(F.day2)); if (!(b.day2 >= 1 && b.day2 <= 31) || b.day2 === b.day) return { err: 'The second due day is another number from 1 to 31.' }; }
    if (['weekly', 'biweekly', 'quarterly', 'semiannual', 'yearly', 'once'].includes(b.often)) { if (!/^\d{4}-\d{2}-\d{2}$/.test(F.first || '')) return { err: b.often === 'once' ? 'Pick the date.' : 'Pick the first due date.' }; b.first = F.first; if (E.CYCLE[b.often]) b.day = E.ymd(E.dn(F.first)).d; }
    if (F.ends && b.often !== 'once') b.ends = F.ends;
    if (E.CYCLE[b.often]) b.setAside = !!F.setAside;
    if (F.debtId) b.debtId = F.debtId;
    return { b };
  }
  function readDebt(F) {
    const old = ui.sheet.id ? debtById(ui.sheet.id) : null;
    const d = Object.assign({}, old || {}, { name: String(F.name || '').trim(), type: F.type || 'other', balance: E.r2(num(F.balance)) });
    if (!d.name) return { err: 'Give the debt a name.' };
    if (!(d.balance >= 0)) return { err: 'Type the balance (what you owe now).' };
    if (d.type === 'bnpl') {
      const each = E.r2(num(F.each)), n = Math.round(num(F.n));
      if (!(each > 0)) return { err: 'Type the amount of each payment.' };
      if (!(n >= 1 && n <= 60)) return { err: 'Type how many payments there are in all (1 to 60).' };
      if (!/^\d{4}-\d{2}-\d{2}$/.test(F.first || '')) return { err: 'Pick the date of the first payment.' };
      if (d.balance > each * n + 0.005) return { err: `${n} payments of ${m2(each)} come to ${m2(each * n)}, less than the amount still to pay.` };
      Object.assign(d, { bnpl: { each, n, freq: F.bfreq || 'biweekly', first: F.first }, apr: 0, min: 0, limit: 0 });
      delete d.promoEnd; delete d.promoApr; delete d.due;
    } else {
      d.apr = num(F.apr); d.min = E.r2(num(F.min)); d.due = Math.round(num(F.due));
      if (!(d.apr >= 0 && d.apr < 100)) return { err: 'Type the interest rate (APR), e.g. 24.99. Use 0 for no interest.' };
      if (!(d.min >= 0)) return { err: 'Type the minimum payment.' };
      if (d.balance > 0 && d.min === 0) return { err: 'Type the minimum payment (more than 0).' };
      if (!(d.due >= 1 && d.due <= 31)) return { err: 'The due day is a number from 1 to 31.' };
      d.limit = d.type === 'card' ? (num(F.limit) || 0) : 0;
      if (F.promo) { d.promoApr = num(F.promoApr) || 0; if (!/^\d{4}-\d{2}-\d{2}$/.test(F.promoEnd || '')) return { err: 'Pick the date the promo ends.' }; d.promoEnd = F.promoEnd; }
      else { delete d.promoEnd; delete d.promoApr; }
      d.payBefore = !!F.payBefore;
      delete d.bnpl;
      d.intPaid = num(F.intPaid) || 0;
    }
    d.orig = Math.max(num(F.orig) || 0, old ? Math.max(old.orig || 0, d.balance) : d.balance);
    if (F.startDate) d.startDate = F.startDate; else delete d.startDate;
    if (!old) d.accruedTo = E.ymOf(T());
    return { d };
  }
  const debtToF = d => ({ name: d.name, type: d.type, balance: String(d.balance), apr: String(d.apr), min: String(d.min), due: String(d.due || ''), limit: d.limit ? String(d.limit) : '',
    promo: !!d.promoEnd, promoApr: String(d.promoApr || 0), promoEnd: d.promoEnd || '', payBefore: !!d.payBefore, orig: String(d.orig || ''), intPaid: String(d.intPaid || ''), startDate: d.startDate || '',
    each: d.bnpl ? String(d.bnpl.each) : '', n: d.bnpl ? String(d.bnpl.n) : '', bfreq: d.bnpl ? d.bnpl.freq : 'biweekly', first: d.bnpl ? d.bnpl.first : '' });

  /* ---------------- first run (guided setup) ---------------- */
  function scrSetup() {
    const st = ui.setup, step = st.step;
    const dots = `<div class="dots" aria-hidden="true">${[1, 2, 3].map(i => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>`;
    const wrap = inner => `<div class="setup">${DEMO ? demoBanner() : ''}${step < 4 ? dots : ''}${inner}</div>`;
    const title = (k, h, p) => `<div class="label" style="text-align:center">${k}</div><h1 class="setuph">${h}</h1><p class="muted small" style="text-align:center;margin:0 0 14px">${p}</p>`;
    const err = st.err ? `<div class="err" role="alert">${esc(st.err)}</div>` : '';
    if (step === 1) return wrap(title('Step 1 of 3 · about 1 minute', 'How do you get paid?', 'The grey text is an example. Type over it.') + `${err}<div class="card">${payFields().replace('<label class="fl">', '<label class="fl" style="margin-top:0">')}</div>
      <button class="btn block" onclick="A.setupNext()">Next: your bills</button>
      <p class="tiny muted" style="text-align:center">You can change all of this later in Settings.${s.sample ? ` <button class="link" onclick="A.setupSkip()">Skip, show me the sample</button>` : ` <button class="link" onclick="A.setupSkip()">Cancel</button>`}</p>`);
    if (step === 2) {
      const F = ui.F;
      return wrap(title('Step 2 of 3', 'Your regular bills', 'Add the big ones now; the rest can wait. Skip debts here: they come next.') + `${err}<div class="card">
        ${st.bills.map((b, i) => `<div class="row"><div class="l"><div>${esc(b.name)}</div><div class="tiny muted">${E.OFTEN_LABEL[b.often]} · ${billWhen(b)}</div></div><span class="r num">${m2(b.amount)} <button class="x" aria-label="Remove ${esc(b.name)}" onclick="A.setupRm('bills',${i})">×</button></span></div>`).join('') || '<div class="small muted">No bills yet.</div>'}
        <div class="addbox"><div class="label">Add a bill</div>
        <div class="twocol"><div>${inp('name', 'Name', 'e.g. Rent', '', 'autocomplete="off"')}</div><div>${inp('amount', 'Amount', 'e.g. 1,150', '', 'inputmode="decimal"')}</div></div>
        <label class="fl" for="f_often">How often</label><select class="field wide" id="f_often" onchange="A.pick('often',this.value,1)">${E.BILL_OFTEN.map(k => `<option value="${k}" ${F.often === k ? 'selected' : ''}>${E.OFTEN_LABEL[k]}</option>`).join('')}</select>
        ${F.often === 'monthly' || F.often === 'semimonthly' ? inp('day', 'Due day', 'e.g. 1', '', 'inputmode="numeric"') + (F.often === 'semimonthly' ? inp('day2', 'Second due day', 'e.g. 15', '', 'inputmode="numeric"') : '') : inp('first', F.often === 'once' ? 'Date' : 'Next due date', '', 'date')}
        <button class="btn ghost block" style="margin-top:10px" onclick="A.setupAddBill()">+ Add this bill</button></div></div>
        <div class="btnrow"><button class="btn ghost" onclick="A.setupBack()">Back</button><button class="btn" onclick="A.setupNext()">Next: your debts</button></div>
        <p class="tiny muted" style="text-align:center">Big bills every 3, 6 or 12 months get a little set aside from each paycheck.</p>`);
    }
    if (step === 3) {
      const F = ui.F;
      return wrap(title('Step 3 of 3', 'What do you owe?', 'Balance, interest rate and minimum. Your statement has all three.') + `${err}<div class="card">
        ${st.debts.map((d, i) => `<div class="row"><div class="l"><div>${esc(d.name)}</div><div class="tiny muted">${S.DEBT_TYPES[d.type]} · ${fmtApr(d.apr)}% · min ${m2(d.min)}</div></div><span class="r num">${m2(d.balance)} <button class="x" aria-label="Remove ${esc(d.name)}" onclick="A.setupRm('debts',${i})">×</button></span></div>`).join('') || '<div class="small muted">No debts yet.</div>'}
        <div class="addbox"><div class="label">Add a debt</div>
        ${inp('name', 'Name', 'e.g. Visa card', '', 'autocomplete="off"')}
        <label class="fl" for="f_type">Type</label><select class="field wide" id="f_type" onchange="A.pick('type',this.value,1)">${Object.entries(S.DEBT_TYPES).filter(([k]) => k !== 'bnpl').map(([k, l]) => `<option value="${k}" ${F.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <div class="twocol"><div>${inp('balance', 'Balance', 'e.g. 3,240', '', 'inputmode="decimal"')}</div><div>${inp('apr', 'APR %', 'e.g. 24.99', '', 'inputmode="decimal"')}</div></div>
        <div class="twocol"><div>${inp('min', 'Minimum a month', 'e.g. 95', '', 'inputmode="decimal"')}</div><div>${inp('due', 'Due day', 'e.g. 20', '', 'inputmode="numeric"')}</div></div>
        ${F.type === 'card' ? inp('limit', 'Credit limit (optional)', 'e.g. 5,000', '', 'inputmode="decimal"') : ''}
        <button class="btn ghost block" style="margin-top:10px" onclick="A.setupAddDebt()">+ Add this debt</button>
        <div class="hint">Pay-later (BNPL) plans and 0% promos: add them under Debts after setup.</div></div></div>
        <div class="card"><label class="fl" style="margin-top:0" for="f_extra">Extra toward debt each month (optional)</label><input class="field wide" id="f_extra" inputmode="decimal" placeholder="e.g. 150" value="${esc(st.extra || '')}" oninput="A.setupExtra(this.value)"><div class="hint">On top of the minimums. You can change it any time in Plan.</div></div>
        <div class="btnrow"><button class="btn ghost" onclick="A.setupBack()">Back</button><button class="btn" onclick="A.setupFinish()">Finish</button></div>`);
    }
    const v = s.pay.amount > 0 ? E.today(s, T()) : null, pl = planNow();
    return wrap(`<div class="card hero" style="padding:28px 16px"><div style="font-size:40px" aria-hidden="true">✓</div><h1 class="setuph" style="margin:4px 0 6px">You're set up</h1>
      <div class="label" style="margin-top:12px">Safe to spend today</div><div class="big num">${v ? money(v.perDay) : '–'}</div>
      ${pl ? `<div class="small muted">Debt-free: <b>${pl.never ? 'not at this rate (raise the extra in Plan)' : fmtM(pl.end.y, pl.end.m)}</b>${s.plan.extra ? ` with ${money(s.plan.extra)} extra a month` : ''}</div>` : ''}</div>
      <div class="card small"><b>One habit:</b> open the app once a day, log what you spent, tick bills as you pay them. That's it.</div>
      <div class="card small"><b>Add it to your home screen</b> so it opens like an app: <b>iPhone</b> (Safari): Share → Add to Home Screen. <b>Android</b> (Chrome): ⋮ → Add to Home screen.</div>
      <button class="btn block" onclick="A.setupDone()">Go to Today</button>`);
  }

  /* ---------------- actions (called from the page) ---------------- */
  const A = window.A = {
    go, open, close, render,
    F(k, v) { ui.F[k] = v; },
    pick(k, v, rerender) { ui.F[k] = v; if (ui.setup) { render(); } else if (rerender) renderSheet(); },
    toggleWhy() { ui.why = !ui.why; render(); },
    openAdd(kind) { const k = kind || 'spend'; open('add', { kind: k, F: addDefaults(k) }); },
    catchOpen() {
      const p = S.catchView(s, T());
      open('catchup', { p, F: { balance: '', unpaid: p.past.filter(x => !x.paid).map(x => x.l.key), off: {}, payLate: false, openA: false, openB: false } });
    },
    catchBal(v) {                                                       // only the result changes while typing, so the keyboard stays put
      ui.F.balance = v; const c = S.catchSum(ui.sheet.p, cuInput());
      document.getElementById('cuRes').innerHTML = catchResult(ui.sheet.p, c); document.getElementById('cuGo').disabled = !c.ok;
    },
    catchFold(k) { ui.F[k] = !ui.F[k]; catchDraw(); },
    catchTick(i) { const k = ui.sheet.p.past[i].l.key, u = ui.F.unpaid; ui.F.unpaid = u.includes(k) ? u.filter(x => x !== k) : [...u, k]; catchDraw(); },
    catchOff(k) { ui.F.off = Object.assign({}, ui.F.off, { [k]: !ui.F.off[k] }); catchDraw(); },
    catchSkip() { ui.F.off = Object.assign({}, ui.F.off, { save: true, extra: true }); catchDraw(); },
    catchPay(v) { ui.F.payLate = v; catchDraw(); },
    catchSave() {
      if (ui.sheet.p.t !== T()) { const F = ui.F; A.catchOpen(); ui.F.balance = F.balance; catchDraw(); return toast('It\'s a new day, so the bills were checked again'); }
      const r = S.catchUp(s, T(), cuInput()); if (r.error) { ui.sheet.err = r.error; return renderSheet(); }
      ui.sheet = null; ui.why = false; S.save(s, T()); render(); window.scrollTo(0, 0);
      toast(`Caught up. Safe to spend today is ${money(E.today(s, T()).perDay)}`, { label: 'Undo', fn: () => A.catchUndo() });
    },
    catchUndo() { if (!S.undoCatchUp(s, T())) return; ui.why = false; commit('Undone. Your number and ticks are back as they were'); window.scrollTo(0, 0); },
    upToDate() {
      const was = JSON.stringify([s.checks, s.touched]); S.upToDate(s, T()); S.save(s, T()); render();
      toast('OK, nothing changed', { label: 'Undo', fn: () => { const [c, k] = JSON.parse(was); s.checks = c; s.touched = k || undefined; commit(); } });
    },
    quickSpend(what) { open('add', { kind: 'spend', F: { what, amount: '', other: false } }); },
    addKind(k) {
      if (k === 'bill' && S.capReached(s, 'bills')) return toast(`The demo keeps up to ${S.CAPS.bills} bills. Get the full app for more.`);
      ui.sheet.kind = k; ui.sheet.err = null; ui.F = addDefaults(k); renderSheet();
    },
    pickWhat(w) { ui.F.what = w; ui.F.other = !w; renderSheet(); },
    spendIn(v) {
      ui.F.amount = v;
      const b = document.getElementById('spendGo'), hh = document.getElementById('spendHint');
      if (b) b.textContent = spendCta(); if (hh) hh.textContent = spendHint();
    },
    saveSpend() {
      const F = ui.F, r = S.addSpend(s, `${F.amount || ''} ${F.what || ''}`.trim(), T());
      if (r.error) { ui.sheet.err = r.error; return renderSheet(); }
      ui.sheet = null; S.save(s, T()); render();
      toast(`Logged ${m2(r.ok.amount)} ${r.ok.what.toLowerCase()}. Safe to spend today is now ${money(E.today(s, T()).perDay)}`);
    },
    addDebtPick(id) { const d = debtById(id); ui.F.debtId = id; ui.F.amount = d ? String(d.bnpl ? d.bnpl.each : Math.min(d.min, d.balance)) : ''; renderSheet(); },
    saveAddPayment() {
      const F = ui.F, r = S.logPayment(s, F.debtId, F.amount, F.date || E.iso(T()), F.extra ? 'extra' : 'min', '', T());
      if (r.error) { ui.sheet.err = r.error; return renderSheet(); }
      ui.sheet = null; commit(r.paidOff ? 'Paid off! Its payment rolls into the next debt' : (F.extra ? 'Extra payment logged · date updated' : 'Payment logged'));
    },
    rmSpend(id, inSheet) {
      const i = s.spends.findIndex(x => x.id === id); if (i < 0) return; const gone = s.spends[i];
      S.removeSpend(s, id); S.save(s, T()); render(); if (inSheet) renderSheet();
      toast(`Removed ${m2(gone.amount)} ${gone.what.toLowerCase()}`, { label: 'Undo', fn: () => { s.spends.splice(Math.min(i, s.spends.length), 0, gone); S.save(s, T()); render(); if (inSheet && ui.sheet && ui.sheet.type === 'spends') renderSheet(); toast('Spend put back'); } });
    },
    tick(where, i) {
      const lines = where === 'cur' ? E.today(s, T()).cur.lines.filter(l => l.kind !== 'setaside') : checkFromOffset(0).c.lines;
      const l = lines[i]; if (!l) return;
      const r = S.toggleLine(s, l, T());
      commit(r.debt ? (r.on ? `Paid. ${r.debt.name} balance is now ${m2(r.debt.balance)}` : `Unticked. ${r.debt.name} balance back to ${m2(r.debt.balance)}`) : (r.on ? 'Marked paid' : 'Unticked'));
    },
    fixTight() {
      const v = E.today(s, T()); const f = v.fix; if (!f) return;
      if (f.kind === 'debt') f.debt.payBefore = true; else f.bill.before = true;
      commit(`${f.name.replace(/ minimum$/, '')} now comes from the check before`);
    },
    leftover(action) {
      const v = E.today(s, T()); const r = S.leftover(s, v, action, T());
      commit(action === 'debt' ? `Extra payment of ${m2(r.amount || 0)} logged${r.paidOff ? '. Paid off!' : ''}` : 'Kept for spending: added to this paycheck');
    },
    setPay(startIso) { const r = S.setCheckPay(s, startIso, document.getElementById('vpay').value, T()); if (r.error) return toast(r.error); commit('Pay saved'); },
    saveCheckPay() { const r = S.setCheckPay(s, ui.sheet.start, ui.F.amount, T()); if (r.error) { ui.sheet.err = r.error; return renderSheet(); } ui.sheet = null; commit('Pay saved'); },
    nagLater() { s.backupNagAt = new Date().toISOString(); commit(); },
    billsTab(k) { ui.billsTab = k; ui.checkOff = 0; render(); },
    checkOff(d) { ui.checkOff += d; render(); },
    calOff(d) { ui.calOff += d; render(); },
    editBill(id) {
      const b = id ? s.bills.find(x => x.id === id) : null;
      if (!b && S.capReached(s, 'bills')) return toast(`The demo keeps up to ${S.CAPS.bills} bills. Get the full app for more.`);
      open('bill', { id, F: b ? { name: b.name, amount: String(b.amount), often: b.often, day: String(b.day || ''), day2: String(b.day2 || ''), first: b.first || '', ends: b.ends || '', before: !!b.before, setAside: !!b.setAside, debtId: b.debtId || '' }
        : { often: 'monthly', setAside: true, before: false } });
    },
    saveBill() {
      const r = readBill(ui.F); if (r.err) { ui.sheet.err = r.err; return renderSheet(); }
      const old = r.b.id && s.bills.find(x => x.id === r.b.id); if (old && old.note) r.b.note = old.note;
      if (old && old.added) r.b.added = old.added; if (!old) r.b.added = E.iso(T());
      const u = S.upsert(s, 'bills', r.b); if (u.error) { ui.sheet.err = u.error; return renderSheet(); }
      ui.sheet = null; commit('Bill saved');
    },
    delBill() { const id = ui.sheet.id; ask('Delete this bill?', 'It comes off every paycheck. Ticks you made for it are kept in your history.', 'Delete', () => { S.removeBill(s, id); commit('Bill deleted'); }, true); },
    editDebt(id) {
      const d = id ? debtById(id) : null;
      if (!d && S.capReached(s, 'debts')) return toast(`The demo keeps up to ${S.CAPS.debts} debts. Get the full app for more.`);
      open('debtForm', { id, F: d ? debtToF(d) : { type: 'card', bfreq: 'biweekly', first: E.iso(T()) } });
    },
    saveDebt() {
      const r = readDebt(ui.F); if (r.err) { ui.sheet.err = r.err; return renderSheet(); }
      const was = r.d.id && debtById(r.d.id);                            // the day the balance was typed, for the catch-up step
      if (!was || was.balance !== r.d.balance) r.d.balAt = E.iso(T()); else if (was.balAt) r.d.balAt = was.balAt;
      const u = S.upsert(s, 'debts', r.d); if (u.error) { ui.sheet.err = u.error; return renderSheet(); }
      const id = u.ok.id; ui.sheet = null; commit('Debt saved'); open('debt', { id });
    },
    delDebt() { const id = ui.sheet.id; ask('Delete this debt?', 'Its payments are deleted too. This can\'t be undone (a backup file can bring it back).', 'Delete', () => { S.removeDebt(s, id); commit('Debt deleted'); }, true); },
    savePayment() {
      const r = S.logPayment(s, ui.sheet.id, ui.F.amount, ui.F.date || E.iso(T()), ui.sheet.kind === 'extra' ? 'extra' : 'min', '', T());
      if (r.error) { ui.sheet.err = r.error; return renderSheet(); }
      const id = ui.sheet.id; commit(r.paidOff ? 'Paid off! Its payment rolls into the next debt' : (ui.sheet.kind === 'extra' ? 'Extra payment logged · date updated' : 'Payment logged')); open('debt', { id });
    },
    rmPayment(pid) { const id = ui.sheet.id; S.removePayment(s, pid); commit('Payment removed'); open('debt', { id }); },
    saveBalance() {
      const d = debtById(ui.sheet.id), a = E.r2(num(ui.F.amount)); if (!(a >= 0)) { ui.sheet.err = 'Type the balance.'; return renderSheet(); }
      d.balance = a; if (a > d.orig) d.orig = a; d.accruedTo = E.ymOf(T()); d.balAt = E.iso(T()); const id = d.id; commit('Balance updated'); open('debt', { id });
    },
    saveLump() {
      const a = E.r2(num(ui.F.amount)); if (!(a > 0)) { ui.sheet.err = 'Type the amount.'; return renderSheet(); }
      if (!/^\d{4}-\d{2}$/.test(ui.F.ym || '')) { ui.sheet.err = 'Pick the month.'; return renderSheet(); }
      s.plan.lumps.push({ id: S.uid('l'), label: String(ui.F.label || 'Extra').trim() || 'Extra', ym: ui.F.ym, amount: a }); ui.sheet = null; commit('One-time extra added');
    },
    rmLump(id) { s.plan.lumps = s.plan.lumps.filter(l => l.id !== id); commit('Removed'); },
    extra(d) { s.plan.extra = Math.max(0, (s.plan.extra || 0) + d); commit(); },
    extraSet(v) { const a = num(v); s.plan.extra = a >= 0 ? E.r2(a) : 0; commit(); },
    strat(k) {
      if (k === 'custom' && !s.plan.custom.length) s.plan.custom = planNow({ strat: s.plan.strat }).order.slice();
      s.plan.strat = k; commit();
    },
    mv(pos, dir) {
      const order = planNow({ strat: 'custom' }).order.slice(); const j = pos + dir;
      if (j < 0 || j >= order.length) return; [order[pos], order[j]] = [order[j], order[pos]];
      s.plan.custom = [...order, ...s.plan.custom.filter(id => !order.includes(id))]; s.plan.strat = 'custom'; commit();
    },
    dragStart(pos) { ui.drag = pos; },
    drop(pos) {
      if (ui.drag == null || ui.drag === pos) return; const order = planNow({ strat: 'custom' }).order.slice();
      const [x] = order.splice(ui.drag, 1); order.splice(pos, 0, x); ui.drag = null;
      s.plan.custom = [...order, ...s.plan.custom.filter(id => !order.includes(id))]; commit();
    },
    print() {
      const th = s.look.theme; document.documentElement.dataset.theme = 'white';
      const back = () => { document.documentElement.dataset.theme = th; window.removeEventListener('afterprint', back); };
      window.addEventListener('afterprint', back); window.print(); setTimeout(back, 1500);
    },
    theme(k) { s.look.theme = k; commit(); },
    cur(c) { s.look.cur = c; commit(); },
    toggleVariable() { s.pay.variable = !s.pay.variable; commit(s.pay.variable ? 'On payday the app will ask how much came in' : 'Using the same pay each check'); },
    editPay() { open('payForm', { F: payToF(s.pay) }); },
    savePaySettings() { const r = readPay(ui.F); if (r.err) { ui.sheet.err = r.err; return renderSheet(); } s.pay = r.pay; ui.sheet = null; commit('Pay saved'); },
    backup() {
      const text = S.backupText(s);
      download(`sheetmeadow-debt-app-backup-${E.iso(E.localToday())}${DEMO ? '-demo' : ''}.json`, text, 'application/json');
      s.lastBackupAt = new Date().toISOString(); s.backupNagAt = null; commit('Backup file saved. Keep it somewhere safe (email it to yourself or save to Drive/iCloud).');
    },
    restore(input) {
      const f = input.files && input.files[0]; input.value = ''; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        let n; try { n = S.restoreText(String(rd.result), DEMO); } catch (e) { return toast('Could not restore: ' + e.message); }
        ask('Restore this backup?', `It replaces what's in the app now with the backup${n.exportedAt ? ' from <b>' + esc(fmtIso(n.exportedAt.slice(0, 10))) + '</b>' : ''}: ${plural(n.debts.length, 'debt')}, ${plural(n.bills.length, 'bill')}, ${plural(n.spends.length, 'spend')}.`, 'Restore', () => {
          s = n; s.setupDone = true; E.accrueInterest(s, T()); S.save(s, T()); ui.s = 'today'; location.hash = 'today'; render(); toast('Backup restored');
        });
      };
      rd.readAsText(f);
    },
    csv() { download(`sheetmeadow-debt-app-${E.iso(E.localToday())}.csv`, S.csv(s), 'text/csv'); toast('CSV saved: debts, payments, spending, bills'); },
    clearSample() { ask('Clear the sample data?', 'Every sample debt, bill and spend goes. Your look settings stay. Then set up your own pay, bills and debts (about 3 minutes).', 'Clear and set up', () => { s = S.clearSample(s, T()); S.save(s, T()); A.setupStart(); }); },
    eraseAll() { ask('Erase all your data?', 'Every debt, bill, payment and spend on this device goes. Download a backup first if you might want it back.', 'Erase everything', () => { const look = s.look; s = S.blank(T()); s.look = look; s.demo = DEMO; S.save(s, T()); A.setupStart(); }, true); },
    confirmYes() { const f = ui.sheet.onYes; ui.sheet = null; renderSheet(); f(); },
    /* setup */
    setupStart() {
      ui.sheet = null;
      ui.setup = { step: 1, payF: payToF(s.pay), bills: s.sample ? [] : s.bills.map(b => Object.assign({}, b)), debts: s.sample ? [] : s.debts.map(d => Object.assign({}, d)), extra: s.sample ? '' : String(s.plan.extra || '') };
      if (s.sample) ui.setup.payF = Object.assign(payToF(s.pay), { amount: '', save: '' });
      ui.F = ui.setup.payF; render(); window.scrollTo(0, 0);
    },
    setupSkip() { ui.setup = null; s.setupDone = true; commit(); },
    setupBack() { const st = ui.setup; st.err = null; st.step--; ui.F = st.step === 1 ? st.payF : st.step === 2 ? { often: 'monthly' } : { type: 'card' }; render(); window.scrollTo(0, 0); },
    setupNext() {
      const st = ui.setup; st.err = null;
      if (st.step === 1) { const r = readPay(st.payF); if (r.err) { st.err = r.err; return render(); } st.pay = r.pay; st.step = 2; ui.F = { often: 'monthly' }; }
      else if (st.step === 2) { if (ui.F.name && ui.F.amount) { A.setupAddBill(); if (st.err) return; } st.step = 3; ui.F = { type: 'card' }; }
      render(); window.scrollTo(0, 0);
    },
    setupAddBill() {
      const st = ui.setup; ui.sheet = { id: null };
      const r = readBill(Object.assign({}, ui.F, { setAside: true })); ui.sheet = null;
      if (r.err) { st.err = r.err; return render(); }
      if (DEMO && st.bills.length >= S.CAPS.bills) { st.err = `The demo keeps up to ${S.CAPS.bills} bills.`; return render(); }
      r.b.id = S.uid('b'); r.b.added = E.iso(T()); st.bills.push(r.b); st.err = null; ui.F = { often: ui.F.often || 'monthly' }; render();
    },
    setupAddDebt() {
      const st = ui.setup; ui.sheet = { id: null };
      const r = readDebt(ui.F); ui.sheet = null;
      if (r.err) { st.err = r.err; return render(); }
      if (DEMO && st.debts.length >= S.CAPS.debts) { st.err = `The demo keeps up to ${S.CAPS.debts} debts.`; return render(); }
      r.d.id = S.uid('d'); r.d.balAt = E.iso(T()); st.debts.push(r.d); st.err = null; ui.F = { type: ui.F.type || 'card' }; render();
    },
    setupRm(what, i) { ui.setup[what].splice(i, 1); render(); },
    setupExtra(v) { ui.setup.extra = v; },
    setupFinish() {
      const st = ui.setup;
      if (ui.F.name && ui.F.balance) { A.setupAddDebt(); if (st.err) return; }
      if (s.sample) s = S.clearSample(s, T());
      s.pay = st.pay; s.bills = st.bills; s.debts = st.debts;
      const ids = s.debts.map(d => d.id);
      s.payments = s.payments.filter(p => ids.includes(p.debtId));
      s.plan.extra = Math.max(0, E.r2(num(st.extra)) || 0);
      s.plan.custom = [...s.plan.custom.filter(id => ids.includes(id)), ...ids.filter(id => !s.plan.custom.includes(id))];
      s.debts.forEach(d => { if (!d.accruedTo) d.accruedTo = E.ymOf(T()); if (d.orig == null) d.orig = d.balance; });
      s.sample = false; s.setupDone = true; s.touched = E.iso(T());
      S.save(s, T()); st.step = 4; render(); window.scrollTo(0, 0);
    },
    setupDone() { ui.setup = null; go('today'); render(); },
  };
  function ask(title, body, yes, onYes, danger) { ui.sheet = { type: 'confirm', title, body, yes, onYes, danger }; renderSheet(); }
  function download(name, text, type) {
    const blob = new Blob([text], { type }), url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  /* ---------------- start ---------------- */
  function route() { const h = location.hash.slice(1); ui.s = SCREENS[h] ? h : 'today'; ui.sheet = null; ui.why = false; render(); }
  window.addEventListener('hashchange', route);
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && ui.sheet) close(); });
  let lastDay = T();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && T() !== lastDay) { lastDay = T(); if (E.accrueInterest(s, T())) S.save(s, T()); render(); } });
  setInterval(() => document.querySelectorAll('.savedago').forEach(el => { el.textContent = rel(s.savedAt); }), 10000);
  window.addEventListener('resize', (() => { let w = window.innerWidth >= 900; return () => { const n = window.innerWidth >= 900; if (n !== w && (ui.s === 'progress' || ui.s === 'plan')) render(); w = n; }; })());
  if (E.accrueInterest(s, T())) S.save(s, T());
  if (!s.savedAt) S.save(s, T());
  const h0 = location.hash.slice(1); ui.s = SCREENS[h0] ? h0 : 'today';
  if (Q.get('theme')) s.look.theme = Q.get('theme');                  // screenshot options (not saved)
  if (!s.setupDone && !Q.has('nosetup')) A.setupStart(); else render();
  const op = Q.get('open');                                           // screenshot options: open a dialog or the sum
  if (op === 'why') A.toggleWhy();
  else if (op && op.startsWith('debt:')) open('debt', { id: op.slice(5), noFocus: true });
  else if (op === 'addbill') A.editBill();
  else if (op && op.startsWith('add:')) { const q = op.split(':'); A.openAdd(q[1] || 'spend'); if (q[1] === 'spend' || !q[1]) { ui.F.amount = q[2] || ''; ui.F.what = q[3] || ''; ui.sheet.noFocus = true; renderSheet(); } }
  else if (op === 'adddebt') A.editDebt();
  else if (op && op.startsWith('catch')) { const q = op.split(':'); A.catchOpen(); ui.F.balance = q[1] || ''; ui.F.openA = /a/.test(q[2] || ''); ui.F.openB = /b/.test(q[2] || ''); if (/u/.test(q[2] || '')) A.catchTick(ui.sheet.p.past.length - 1); ui.sheet.noFocus = true; renderSheet(); if (/s/.test(q[2] || '')) { A.catchSave(); if (/w/.test(q[2])) A.toggleWhy(); } }
  else if (op && op.startsWith('setup')) { A.setupStart(); ui.setup.step = +op.slice(5) || 1; if (ui.setup.step > 1) { ui.setup.pay = s.pay; ui.F = ui.setup.step === 2 ? { often: 'monthly' } : { type: 'card' }; } render(); }
  window.SMApp = { get state() { return s; }, ui, T };
})();
