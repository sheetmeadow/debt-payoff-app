/* SheetMeadow Debt Payoff & Paycheck Budget App: data (localStorage, schema version, sample data, actions,
   backup/restore, CSV). No DOM except localStorage, so it can be tested on its own. */
(function (root) {
  'use strict';
  const E = root.SMEngine;
  const { r2, dn, iso, ymd, mk } = E;
  const SCHEMA = 1;
  const APP_ID = 'sheetmeadow-debt-paycheck-app';
  const VERSION = '1.1.0';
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
    s.sample = true; s.demo = !!demo; s.createdAt = iso(t) + 'T00:00:00.000Z';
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
    touch(s, t); s.spends.push(x);
    return { ok: x };
  }
  function removeSpend(s, id) { s.spends = s.spends.filter(x => x.id !== id); }

  /** Tick or untick a line from a check (bill, set-aside bill, or debt payment). */
  function toggleLine(s, line, t) {
    touch(s, t);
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
  function logPayment(s, debtId, amount, date, kind, note, t) {
    const d = s.debts.find(x => x.id === debtId); const a = r2(num(amount));
    if (!d || !(a > 0)) return { error: 'Type the amount paid' };
    if (t != null) touch(s, t);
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
      if (target) return logPayment(s, target, view.prev.left, iso(t), 'leftover', 'Left over from the ' + iso(view.prev.start) + ' paycheck', t);
    }
    return { ok: true };
  }
  function setCheckPay(s, startIso, amount, t) {
    const a = num(amount); if (!(a >= 0)) return { error: 'Type what came in' };
    if (t != null) touch(s, t);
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

  /* ---------------- catch-up: "Been away? Type your bank balance" (v1.1) ----------------
     Rules: catch-up-design-spec-2026-12-25.md. The typed balance is kept on the current check as checks[start].reset. */
  const AWAY_DAYS = 3;                                       // full days with nothing logged before the card shows
  const checkOf = (s, start) => (s.checks[iso(start)] = s.checks[iso(start)] || {});
  /** The last day something was logged (a spend, tick, payment, typed pay, or the setup). */
  function lastTouch(s, t) {
    const days = [s.touched, (s.createdAt || '').slice(0, 10), ...s.spends.map(x => x.date), ...s.payments.map(x => x.date)].filter(Boolean).map(dn).filter(d => d <= t);
    return days.length ? Math.max(...days) : t;
  }
  /** Were days missed? A gap stays open after new logging, until a catch-up, "I'm up to date" or the next paycheck. */
  function awayInfo(s, t) {
    if (!(s.pay.amount > 0)) return { away: false, since: t };
    const gap = (s.checks[iso(E.checkAt(s.pay, t).start)] || {}).gap;
    const since = gap ? dn(gap) : lastTouch(s, t);
    return { away: !!gap || t - since > AWAY_DAYS, since };
  }
  function markGap(s, t, since) {
    const c = E.checkAt(s.pay, t); checkOf(s, c.start).gap = iso(since);
    if (since < c.start) checkOf(s, c.prev).gap = iso(since);
  }
  function touch(s, t) { const a = awayInfo(s, t); if (a.away) markGap(s, t, a.since); s.touched = iso(t); }
  function upToDate(s, t) {
    const c = E.checkAt(s.pay, t); [c.start, c.prev].forEach(k => { if (s.checks[iso(k)]) delete s.checks[iso(k)].gap; });
    s.touched = iso(t);
  }
  /** "You had $84 left" is only true when no days were missed in that paycheck. */
  function leftoverOk(s, v) {
    const p = s.checks[iso(v.prev.start)] || {};
    return !p.leftover && !p.gap && !awayInfo(s, v.t).away;
  }
  /** Money that should be saved by now for the big bills (every 3/6/12 months), and the ones due before payday in full. */
  function potSoFar(s, t, cur, open) {
    const made = dn((s.createdAt || iso(t)).slice(0, 10));
    return r2(s.bills.filter(E.isSetAside).reduce((u, b) => {
      if (open.some(l => l.kind === 'potbill' && l.bill.id === b.id && l.due >= t)) return u + b.amount;
      const last = E.dueDates(b, t - 800, cur.next - 1).filter(d => d < t || s.paid[`bill:${b.id}|${iso(d)}`]).pop();
      const from = Math.max(E.checkAt(s.pay, Math.min(t, b.added ? Math.max(made, dn(b.added)) : made)).start, last != null ? last + 1 : -1e9);
      return u + Math.min(b.amount, E.paydays(s.pay, from, cur.start).length * E.setAsidePerCheck(b, s.pay.freq));
    }, 0));
  }
  /** What the catch-up sheet shows: bills due before today and not ticked, and what is still to come. */
  function catchView(s, t) {
    const info = awayInfo(s, t), cur = E.today(s, t).cur, since = E.checkAt(s.pay, info.since).start;
    const P = E.paydays(s.pay, since - 130, cur.start + 130), i = P.indexOf(cur.start), open = cur.lines.slice();
    // earlier paychecks since the last log, and bills the check before pays "one check earlier"
    for (let k = Math.max(0, Math.min(i, P.indexOf(since)) - 1); k < i; k++)
      E.checkDetail(s, P, k).lines.forEach(l => { if (l.due >= since && !open.some(x => x.key === l.key)) open.push(l); });
    const all = open.filter(l => l.kind !== 'setaside' && !l.paid && l.amount > 0).sort((a, b) => a.due - b.due);
    const left = {}; s.debts.forEach(d => { left[d.id] = Math.max(0, d.balance); });
    const used = new Set(), past = [];
    all.filter(l => l.due < t).forEach(l => {
      const d = s.debts.find(x => x.id === (l.kind === 'debt' ? l.debt.id : l.bill.debtId));
      if (!d) return past.push({ l, paid: !l.late, lowers: false });
      // no lowering when the balance was typed after the due date, or the payment was logged by hand
      const typed = dn(d.balAt || (s.createdAt || '1970-01-01').slice(0, 10)) > l.due && !d.bnpl;
      const hand = !typed && s.payments.find(p => p.debtId === d.id && p.kind === 'min' && !p.key && !used.has(p.id) && Math.abs(dn(p.date) - l.due) <= 10);
      if (hand) used.add(hand.id);
      if (typed || hand) return past.push({ l, paid: !l.late, lowers: false });
      const amount = l.kind === 'debt' ? r2(Math.min(l.amount, left[d.id])) : l.amount;
      if (!(amount > 0)) return;
      left[d.id] = r2(Math.max(0, left[d.id] - amount));
      past.push({ l: amount === l.amount ? l : Object.assign({}, l, { amount }), paid: !l.late, lowers: true });
    });
    const paidExtra = s.payments.filter(p => p.kind === 'extra' && dn(p.date) >= cur.start && dn(p.date) <= t).reduce((u, p) => u + p.amount, 0);
    const p = { s, t, cur, past, open: all, days: cur.next - t, since: info.since, away: info.away, long: info.away && t - info.since > 31,
      askPay: t - cur.start <= 3, usualPay: cur.pay, save: s.pay.save || 0, extra: r2(Math.max(0, E.extraPerCheck(s) - paidExtra)), pot: potSoFar(s, t, cur, all) };
    p.coming = catchSum(p, { balance: 0 }).coming;
    return p;
  }
  /** The sum for what is typed so far. It runs the real catch-up on a copy, so the number shown is the number you get. */
  function catchSum(p, F) {
    const b = num(F.balance), ok = !isNaN(b), c = JSON.parse(JSON.stringify(p.s));
    applyCatch(c, p.t, Object.assign({}, F, { balance: ok ? b : 0 }), p);
    const v = E.today(c, p.t), cur = v.cur, un = new Set(F.unpaid || []), paid = p.past.filter(x => !un.has(x.l.key));
    const lines = cur.lines.filter(l => l.counted > 0);
    return { ok, perDay: v.perDay, left: cur.left, held: r2(cur.bills + cur.save + cur.extra + cur.pot), paidN: paid.length, paidSum: r2(paid.reduce((u, x) => u + x.l.amount, 0)),
      coming: lines.filter(l => !l.late), late: lines.filter(l => l.late) };
  }
  const stored = l => ({ kind: l.kind, bill: l.bill && l.bill.id, debt: l.debt && l.debt.id, name: l.name, due: l.due, amount: l.amount, key: l.key });
  /** F = {balance, unpaid: [keys], off: {pot, save, extra}, payLate}. */
  function applyCatch(s, t, F, p) {
    const un = new Set(F.unpaid || []), off = F.off || {}, start = p.cur.start, prev = E.checkAt(s.pay, t).prev;
    const ck = checkOf(s, start), pk = checkOf(s, prev), ticked = [];
    const undo = { touched: s.touched, gap: ck.gap || (p.away ? iso(p.since) : null), prevGap: pk.gap || null, prevLeftover: pk.leftover || null, reset: ck.reset || null };
    const late = p.past.filter(x => un.has(x.l.key)).map(x => x.l);
    p.past.filter(x => !un.has(x.l.key)).forEach(({ l, lowers }) => {
      s.paid[l.key] = true; ticked.push(l.key);
      const d = s.debts.find(x => x.id === (l.kind === 'debt' ? l.debt.id : l.bill.debtId)); if (!d) return;
      const amt = lowers ? r2(Math.min(l.amount, Math.max(0, d.balance))) : 0;
      s.payments.push({ id: uid('p'), debtId: d.id, date: iso(l.due), amount: amt, kind: 'min', key: l.key, shown: l.amount });
      d.balance = r2(d.balance - amt);
    });
    const mine = new Set(p.cur.lines.map(l => l.key));
    delete ck.gap; delete pk.gap; if (!pk.leftover) pk.leftover = 'skipped';     // that money is in the balance now
    ck.reset = { date: iso(t), balance: r2(num(F.balance)), payLate: !!(F.payLate && p.askPay),
      gone: p.cur.lines.filter(l => l.key && s.paid[l.key]).map(l => l.key), ticked, late: late.map(l => l.key), lateLines: late.map(stored),
      added: p.open.filter(l => !mine.has(l.key) && (l.due >= t ? l.kind !== 'potbill' : un.has(l.key))).map(stored).concat(p.cur.lines.filter(l => l.late && un.has(l.key)).map(stored)),
      spends: s.spends.filter(x => dn(x.date) >= start && dn(x.date) <= t).map(x => x.id),
      pot: off.pot ? 0 : p.pot, save: off.save ? 0 : p.save, extra: off.extra ? 0 : p.extra, undo };
    s.touched = iso(t);
  }
  function catchUp(s, t, F) {
    if (isNaN(num(F.balance))) return { error: 'Type your bank balance first' };
    applyCatch(s, t, F, catchView(s, t));
    return { ok: true };
  }
  /** Puts the old number, ticks and debt balances back. Spends logged since are kept. Only until the next payday. */
  function undoCatchUp(s, t) {
    const c = E.checkAt(s.pay, t), ck = s.checks[iso(c.start)], r = ck && ck.reset; if (!r) return false;
    const pk = checkOf(s, c.prev), u = r.undo;
    r.ticked.forEach(k => {
      if (!s.paid[k]) return; delete s.paid[k];
      s.payments.filter(p => p.key === k).forEach(p => { const d = s.debts.find(x => x.id === p.debtId); if (d) d.balance = r2(d.balance + p.amount); });
      s.payments = s.payments.filter(p => p.key !== k);
    });
    if (u.reset) ck.reset = u.reset; else delete ck.reset;
    if (u.gap) ck.gap = u.gap; if (u.prevGap) pk.gap = u.prevGap;
    if (u.prevLeftover) pk.leftover = u.prevLeftover; else delete pk.leftover;
    if (u.touched) s.touched = u.touched; else delete s.touched;
    return true;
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
    leftover, setCheckPay, lastTouch, awayInfo, touch, upToDate, leftoverOk, catchView, catchSum, catchUp, undoCatchUp, upsert, removeDebt, removeBill, clearSample, backupText, restoreText, csv, backupDue };
})(typeof window !== 'undefined' ? window : globalThis);
