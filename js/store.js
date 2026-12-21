/* SheetMeadow Debt Payoff & Paycheck Budget App: data (localStorage, schema version, sample data, actions,
   backup/restore, CSV). No DOM except localStorage, so it can be tested on its own. */
(function (root) {
  'use strict';
  const E = root.SMEngine;
  const { r2, dn, iso, ymd, mk } = E;
  const SCHEMA = 1;
  const APP_ID = 'sheetmeadow-debt-paycheck-app';
  const VERSION = '1.0.0';
  const CAPS = { debts: 5, bills: 8, spends: 15 };
  const DEBT_TYPES = { card: 'Credit card', personal: 'Personal loan', car: 'Car loan', mortgage: 'Mortgage', student: 'Student loan', bnpl: 'Pay later (BNPL)', other: 'Other' };
  const CURRENCIES = ['$', '£', '€', 'A$', 'C$'];

  let seq = Date.now() % 1e6;
  const uid = p => `${p}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const nowIso = () => new Date().toISOString();

  function blank(t) {
    const fri = t - ((E.dow(t) - 5 + 7) % 7);
    return {
      app: APP_ID, schema: SCHEMA, createdAt: nowIso(), savedAt: null, lastBackupAt: null, backupNagAt: null,
      sample: false, setupDone: false, demo: false,
      look: { theme: 'light', cur: '$' },
      pay: { freq: 'biweekly', anchor: iso(fri), d1: 15, d2: 31, amount: 0, variable: false, save: 0 },
      checks: {}, bills: [], debts: [], payments: [], paid: {}, spends: [],
      plan: { strat: 'avalanche', extra: 0, custom: [], lumps: [] }, history: {},
    };
  }

  /** Sample data, dated around day t so it always looks alive. Labelled "Sample data" until cleared. */
  function sample(t, demo) {
    const s = blank(t);
    s.sample = true; s.demo = !!demo;
    const T = ymd(t);
    const pay0 = t - ((E.dow(t) - 5 + 7) % 7);            // the last Friday (today if Friday) is payday
    const pay = s.pay; Object.assign(pay, { freq: 'biweekly', anchor: iso(pay0), amount: 1850, save: 100 });
    const ins = E.ymAdd(T.y, T.m, 2), prime = E.ymAdd(T.y, T.m, 5), dent = E.ymAdd(T.y, T.m, 3);
    s.bills = [
      { id: 'sb1', name: 'Rent', amount: 1150, often: 'monthly', day: 1 },
      { id: 'sb2', name: 'Internet', amount: 60, often: 'monthly', day: 9 },
      { id: 'sb3', name: 'Phone', amount: 65, often: 'monthly', day: 12 },
      { id: 'sb4', name: 'Electric', amount: 92, often: 'monthly', day: 14, note: 'amount varies: this is an estimate' },
      { id: 'sb5', name: 'Spotify', amount: 11.99, often: 'monthly', day: 16 },
      { id: 'sb6', name: 'Car insurance', amount: 372, often: 'semiannual', day: 21, first: iso(mk(ins.y, ins.m, 21)), setAside: true },
      { id: 'sb7', name: 'Amazon Prime', amount: 139, often: 'yearly', day: 2, first: iso(mk(prime.y, prime.m, 2)), setAside: true },
    ];
    if (!demo) s.bills.push({ id: 'sb8', name: 'Dentist', amount: 180, often: 'once', first: iso(mk(dent.y, dent.m, 9)) });
    const k0 = pay0 + 7 - 4 * 14;                          // Klarna: 8 instalments every 2 weeks, the next 4 still to pay
    s.debts = [
      { id: 'sd1', name: 'Visa card', type: 'card', balance: 3240, orig: 4100, apr: 24.99, min: 95, due: 20, limit: 5000, intPaid: 418 },
      { id: 'sd2', name: 'Store card', type: 'card', balance: 860, orig: 1300, apr: 29.99, min: 35, due: 3, limit: 1500, intPaid: 162 },
      { id: 'sd3', name: 'Car loan', type: 'car', balance: 9800, orig: 12400, apr: 6.9, min: 285, due: 18, intPaid: 390 },
      { id: 'sd4', name: 'Student loan', type: 'student', balance: 14500, orig: 16200, apr: 5.5, min: 165, due: 25, intPaid: 455 },
      { id: 'sd5', name: 'Klarna (pay in 8)', type: 'bnpl', balance: 240, orig: 480, apr: 0, min: 0, intPaid: 0, bnpl: { each: 60, n: 8, freq: 'biweekly', first: iso(k0) } },
    ];
    if (!demo) s.debts.push({ id: 'sd6', name: 'Medical bill', type: 'other', balance: 1200, orig: 1920, apr: 0, min: 50, due: 28, intPaid: 0 });
    s.debts.forEach(d => { d.accruedTo = E.ymOf(t); });
    s.plan = { strat: 'avalanche', extra: 325, custom: ['sd2', 'sd1', 'sd5', 'sd6', 'sd3', 'sd4'].filter(id => s.debts.some(d => d.id === id)),
      lumps: [{ id: 'sl1', label: 'Tax refund', ym: E.ymKey(T.m <= 3 ? T.y : T.y + 1, 4), amount: 1200 },
        { id: 'sl2', label: 'Bonus', ym: E.ymKey(T.m < 12 ? T.y : T.y + 1, 12), amount: 500 }] };
    const sp = [[0, 'Groceries', 142.30], [1, 'Gas', 48], [1, 'Lunch', 14.50], [2, 'Pharmacy', 26.20], [2, 'Takeout', 37]];
    s.spends = sp.filter(x => pay0 + x[0] <= t).map((x, i) => ({ id: 'ss' + i, date: iso(pay0 + x[0]), what: x[1], amount: x[2] }));
    // a few past payments so the debt detail and Progress are not empty
    const p1 = pay0 - 14, p2 = pay0 - 28;
    s.payments = [
      { id: 'sp1', debtId: 'sd2', date: iso(p1), amount: 150, kind: 'extra' },
      { id: 'sp2', debtId: 'sd2', date: iso(p2), amount: 84, kind: 'leftover' },
      { id: 'sp3', debtId: 'sd1', date: iso(p2), amount: 95, kind: 'min' },
    ];
    // spending in the last paycheck, so it ended with $84 left (the leftover → debt prompt on Today)
    const prev = E.today(s, t).prev;
    const want = E.r2(prev.plan - 84);
    if (want > 0) [['Groceries', .34], ['Gas', .12], ['Eating out', .14], ['Kids', .16], ['Household', .24]].forEach(([w, f], i, a) => {
      const amt = i < a.length - 1 ? E.r2(Math.round(want * f)) : E.r2(want - a.slice(0, -1).reduce((u, x) => u + E.r2(Math.round(want * x[1])), 0));
      s.spends.unshift({ id: 'sq' + i, date: iso(prev.start + 1 + i * 2), what: w, amount: amt });
    });
    const total = s.debts.reduce((u, d) => u + d.balance, 0);
    [6, 5, 4, 3, 2, 1].forEach((back, j) => { const m = E.ymAdd(T.y, T.m, -back); s.history[E.ymKey(m.y, m.m)] = Math.round(total + (6 - j) * 1050 + (j % 2) * 140); });
    s.history[E.ymOf(t)] = total;
    return s;
  }

  /* ---------------- load / save / migrate ---------------- */
  const key = demo => demo ? 'sm-debt-app-demo' : 'sm-debt-app';
  /** Bring any older or partial data up to this schema. Throws on something that isn't our data. */
  function migrate(o) {
    if (!o || typeof o !== 'object') throw new Error('not a backup');
    if (o.app && o.app !== APP_ID) throw new Error('this file is from a different app');
    if ((o.schema || 0) > SCHEMA) throw new Error('this backup is from a newer version of the app; refresh the app first');
    const b = blank(E.localToday());
    const s = Object.assign({}, b, o);
    s.look = Object.assign({}, b.look, o.look); s.pay = Object.assign({}, b.pay, o.pay); s.plan = Object.assign({}, b.plan, o.plan);
    ['bills', 'debts', 'payments', 'spends'].forEach(k => { if (!Array.isArray(s[k])) s[k] = []; });
    ['checks', 'paid', 'history'].forEach(k => { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; });
    if (!Array.isArray(s.plan.lumps)) s.plan.lumps = [];
    if (!Array.isArray(s.plan.custom)) s.plan.custom = [];
    s.debts.forEach(d => { d.balance = +d.balance || 0; d.apr = +d.apr || 0; d.min = +d.min || 0; if (d.orig == null) d.orig = d.balance; if (!d.id) d.id = uid('d'); });
    s.bills.forEach(b2 => { b2.amount = +b2.amount || 0; if (!b2.id) b2.id = uid('b'); });
    s.spends.forEach(x => { x.amount = +x.amount || 0; if (!x.id) x.id = uid('s'); });
    s.app = APP_ID; s.schema = SCHEMA;
    return s;
  }
  function load(demo, t) {
    let s = null;
    try { const raw = root.localStorage.getItem(key(demo)); if (raw) s = migrate(JSON.parse(raw)); } catch (e) { s = null; }
    if (!s) s = sample(t, demo);
    s.demo = !!demo;
    return s;
  }
  function save(s, t) {
    if (t != null) s.history[E.ymOf(t)] = r2(totalDebt(s));
    s.savedAt = nowIso();
    root.localStorage.setItem(key(s.demo), JSON.stringify(s));
  }

  /* ---------------- helpers ---------------- */
  const totalDebt = s => r2(s.debts.reduce((u, d) => u + Math.max(0, d.balance), 0));
  const origTotal = s => r2(s.debts.reduce((u, d) => u + Math.max(d.orig || 0, d.balance), 0));
  const num = v => { if (typeof v === 'number') return v; const x = parseFloat(String(v || '').replace(/[^0-9.\-]/g, '')); return isNaN(x) ? NaN : x; };
  const capReached = (s, what) => s.demo && s[what].length >= CAPS[what];

  /* ---------------- actions ---------------- */
  /** "12 lunch", "lunch 12", "12.50" → {amount, what}. */
  function parseSpend(text) {
    const m = String(text).trim().match(/^(?:([^\d\-]*?)\s*)?(-?\d[\d,]*(?:\.\d{1,2})?)\s*(.*)$/);
    if (!m) return null;
    const amount = num(m[2]); if (!(amount > 0)) return null;
    const what = ((m[1] || '') + ' ' + (m[3] || '')).replace(/^[\s$£€]+|\s+$/g, '').replace(/^(A|C)\$\s*/, '').trim();
    return { amount: r2(amount), what: what ? what[0].toUpperCase() + what.slice(1) : 'Spending' };
  }
  function addSpend(s, text, t) {
    const p = parseSpend(text);
    if (!p) return { error: 'Type an amount first, like 12 lunch' };
    if (capReached(s, 'spends')) return { error: `The demo keeps up to ${CAPS.spends} spends. Get the full app for more.`, cap: true };
    const x = { id: uid('s'), date: iso(t), what: p.what, amount: p.amount };
    s.spends.push(x);
    return { ok: x };
  }
  function removeSpend(s, id) { s.spends = s.spends.filter(x => x.id !== id); }

  /** Tick or untick a line from a check (bill, set-aside bill, or debt payment). */
  function toggleLine(s, line, t) {
    const on = !s.paid[line.key];
    if (on) s.paid[line.key] = true; else delete s.paid[line.key];
    const debtId = line.kind === 'debt' ? line.debt.id : (line.bill && line.bill.debtId);
    if (!debtId) return { on };
    const d = s.debts.find(x => x.id === debtId); if (!d) return { on };
    if (on) {
      const amt = r2(Math.min(line.amount, Math.max(0, d.balance)));
      s.payments.push({ id: uid('p'), debtId, date: iso(line.due != null ? Math.min(line.due, t) : t), amount: amt, kind: 'min', key: line.key });
      d.balance = r2(d.balance - amt);
      return { on, debt: d, amount: amt };
    }
    const p = s.payments.filter(x => x.key === line.key);
    p.forEach(x => { d.balance = r2(d.balance + x.amount); });
    s.payments = s.payments.filter(x => x.key !== line.key);
    return { on, debt: d };
  }
  /** A payment typed on a debt (regular or extra). Lowers the balance. */
  function logPayment(s, debtId, amount, date, kind, note) {
    const d = s.debts.find(x => x.id === debtId); const a = r2(num(amount));
    if (!d || !(a > 0)) return { error: 'Type the amount paid' };
    const amt = r2(Math.min(a, Math.max(0, d.balance)));
    s.payments.push({ id: uid('p'), debtId, date, amount: amt, kind: kind || 'extra', note: note || '' });
    d.balance = r2(d.balance - amt);
    return { ok: true, amount: amt, paidOff: d.balance <= 0.005 };
  }
  function removePayment(s, id) {
    const p = s.payments.find(x => x.id === id); if (!p) return;
    const d = s.debts.find(x => x.id === p.debtId); if (d) d.balance = r2(d.balance + p.amount);
    if (p.key) delete s.paid[p.key];
    s.payments = s.payments.filter(x => x.id !== id);
  }
  /** Leftover of the last check: send it to a debt, or keep it for this check. */
  function leftover(s, view, action, t) {
    const prevKey = iso(view.prev.start), curKey = iso(view.cur.start);
    s.checks[prevKey] = Object.assign({}, s.checks[prevKey], { leftover: action, leftoverAmount: r2(view.prev.left) });
    if (action === 'keep') s.checks[curKey] = Object.assign({}, s.checks[curKey], { carried: r2(view.prev.left) });
    if (action === 'debt') {
      const pl = E.plan(s, t); const target = pl.order.find(id => { const d = s.debts.find(x => x.id === id); return d && d.balance > 0.005; });
      if (target) return logPayment(s, target, view.prev.left, iso(t), 'leftover', 'Left over from the ' + iso(view.prev.start) + ' paycheck');
    }
    return { ok: true };
  }
  function setCheckPay(s, startIso, amount) {
    const a = num(amount); if (!(a >= 0)) return { error: 'Type what came in' };
    s.checks[startIso] = Object.assign({}, s.checks[startIso], { amount: r2(a) });
    return { ok: true };
  }
  function upsert(s, what, obj) {
    const list = s[what], i = list.findIndex(x => x.id === obj.id);
    if (i >= 0) { list[i] = obj; return { ok: obj }; }
    if (capReached(s, what)) return { error: `The demo keeps up to ${CAPS[what]} ${what}. Get the full app for more.`, cap: true };
    obj.id = obj.id || uid(what[0]);
    list.push(obj);
    if (what === 'debts' && !s.plan.custom.includes(obj.id)) s.plan.custom.push(obj.id);
    return { ok: obj };
  }
  function removeDebt(s, id) {
    s.debts = s.debts.filter(d => d.id !== id);
    s.payments = s.payments.filter(p => p.debtId !== id);
    s.plan.custom = s.plan.custom.filter(x => x !== id);
    s.bills.forEach(b => { if (b.debtId === id) delete b.debtId; });
  }
  function removeBill(s, id) { s.bills = s.bills.filter(b => b.id !== id); }
  function clearSample(s, t) {
    const n = blank(t);
    n.look = s.look; n.demo = s.demo; n.setupDone = s.setupDone; n.lastBackupAt = s.lastBackupAt;
    n.pay = Object.assign({}, s.pay);
    if (s.sample) n.pay.amount = 0;
    return n;
  }

  /* ---------------- backup / restore / CSV ---------------- */
  function backupText(s) {
    return JSON.stringify(Object.assign({}, s, { exportedAt: nowIso(), version: VERSION }), null, 1);
  }
  function restoreText(text, demo) {
    let o; try { o = JSON.parse(text); } catch (e) { throw new Error('this file is not a backup (it is not JSON)'); }
    if (!o || o.app !== APP_ID) throw new Error('this file is not a backup from this app');
    const s = migrate(o); s.demo = !!demo;
    return s;
  }
  const csvCell = v => { const t = v == null ? '' : String(v); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  function csv(s) {
    const L = [];
    const row = a => L.push(a.map(csvCell).join(','));
    row(['Debts']);
    row(['Name', 'Type', 'Balance', 'Starting balance', 'APR %', 'Minimum', 'Due day', 'Credit limit', 'Promo APR %', 'Promo ends', 'Interest paid (estimated)']);
    s.debts.forEach(d => row([d.name, DEBT_TYPES[d.type] || d.type, d.balance, d.orig, d.apr, d.bnpl ? `${d.bnpl.each} x ${d.bnpl.n}` : d.min, d.due || '', d.limit || '', d.promoEnd ? d.promoApr || 0 : '', d.promoEnd || '', d.intPaid || 0]));
    L.push('');
    row(['Debt payments']);
    row(['Date', 'Debt', 'Amount', 'Kind', 'Note']);
    s.payments.slice().sort((a, b) => a.date < b.date ? -1 : 1).forEach(p => { const d = s.debts.find(x => x.id === p.debtId); row([p.date, d ? d.name : '', p.amount, { min: 'Regular payment', extra: 'Extra payment', leftover: 'Leftover to debt' }[p.kind] || p.kind, p.note || '']); });
    L.push('');
    row(['Spending']);
    row(['Date', 'What', 'Amount']);
    s.spends.slice().sort((a, b) => a.date < b.date ? -1 : 1).forEach(x => row([x.date, x.what, x.amount]));
    L.push('');
    row(['Bills']);
    row(['Name', 'Amount', 'How often', 'Due day', 'First date', 'Ends', 'Pay from']);
    s.bills.forEach(b => row([b.name, b.amount, E.OFTEN_LABEL[b.often], b.day || '', b.first || '', b.ends || '', b.before ? 'One check earlier' : 'The check before it is due']));
    return '\ufeff' + L.join('\r\n') + '\r\n';
  }

  /* ---------------- backup reminder ---------------- */
  function backupDue(s, nowMs) {
    if (s.sample) return false;
    const day = 864e5;
    if (s.backupNagAt && nowMs - Date.parse(s.backupNagAt) < 7 * day) return false;
    const since = s.lastBackupAt ? Date.parse(s.lastBackupAt) : Date.parse(s.createdAt) - 27 * day;
    return nowMs - since > 30 * day;
  }

  root.SMStore = { SCHEMA, APP_ID, VERSION, CAPS, DEBT_TYPES, CURRENCIES, uid, blank, sample, migrate, load, save, key,
    totalDebt, origTotal, num, capReached, parseSpend, addSpend, removeSpend, toggleLine, logPayment, removePayment,
    leftover, setCheckPay, upsert, removeDebt, removeBill, clearSample, backupText, restoreText, csv, backupDue };
})(typeof window !== 'undefined' ? window : globalThis);
