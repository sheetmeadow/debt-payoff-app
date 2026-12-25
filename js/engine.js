/* SheetMeadow Debt Payoff & Paycheck Budget App: engine (no DOM).
   Dates are whole day numbers (days since 1970-01-01, UTC), so time zones and summer time never shift a day.
   Paycheck rules match the Paycheck Planner (paycheck-planner/design-spec-2026-12-19.md sec. 2 and 2a):
   - a bill is paid from the last payday on or before its due date; "one check earlier" moves it back one check;
   - a day past the month end (e.g. the 31st) means the last day of that month.
   Payoff rules match the 2a spreadsheet (debt-payoff/src/test_sheet.py simulate): each month interest is added
   (rounded to cents), minimums are paid, then the rest of the fixed budget goes to debts in priority order. */
(function (root) {
  'use strict';
  const DAY = 864e5;
  const r2 = x => Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100;

  /* ---------------- dates ---------------- */
  const dim = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();          // m = 1..12
  const mk = (y, m, d) => { while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; }
    return Date.UTC(y, m - 1, Math.min(Math.max(1, d), dim(y, m))) / DAY; };
  const dn = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return Date.UTC(y, m - 1, d) / DAY; };
  const iso = n => new Date(n * DAY).toISOString().slice(0, 10);
  const ymd = n => { const t = new Date(n * DAY); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; };
  const dow = n => new Date(n * DAY).getUTCDay();
  const ymKey = (y, m) => `${y}-${String(m).padStart(2, '0')}`;
  const ymOf = n => { const t = ymd(n); return ymKey(t.y, t.m); };
  const ymParse = s => { const [y, m] = s.split('-').map(Number); return { y, m }; };
  const ymAdd = (y, m, k) => { const t = y * 12 + (m - 1) + k; return { y: Math.floor(t / 12), m: (t % 12 + 12) % 12 + 1 }; };
  const ymIndex = (y, m) => y * 12 + (m - 1);
  const localToday = () => { const t = new Date(); return Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / DAY; };

  /* ---------------- paydays ---------------- */
  const STEP = { weekly: 7, biweekly: 14, fourweekly: 28 };
  const CHECKS_PER_YEAR = { weekly: 52, biweekly: 26, fourweekly: 13, semimonthly: 24, monthly: 12 };
  const PAY_LABEL = { weekly: 'Weekly', biweekly: 'Every 2 weeks', fourweekly: 'Every 4 weeks', semimonthly: 'Twice a month', monthly: 'Monthly' };

  /** Every payday in [a, b], sorted, no repeats. pay = {freq, anchor (a known payday, ISO), d1, d2}. */
  function paydays(pay, a, b) {
    const out = [];
    const step = STEP[pay.freq];
    if (step) {
      const anc = dn(pay.anchor);
      let k = Math.ceil((a - anc) / step);
      for (let d = anc + k * step; d <= b; d += step) out.push(d);
      return out;
    }
    const s = ymd(a), e = ymd(b);
    for (let i = ymIndex(s.y, s.m); i <= ymIndex(e.y, e.m); i++) {
      const y = Math.floor(i / 12), m = i % 12 + 1;
      const days = pay.freq === 'monthly' ? [pay.d1] : [pay.d1, pay.d2];
      const ds = [...new Set(days.map(d => mk(y, m, d)))].sort((x, z) => x - z);
      ds.forEach(d => { if (d >= a && d <= b) out.push(d); });
    }
    return out;
  }
  /** The check that covers day t: {start, next, prev, after}. */
  function checkAt(pay, t) {
    const P = paydays(pay, t - 130, t + 130);
    let k = -1; for (let i = 0; i < P.length; i++) if (P[i] <= t) k = i;
    return { start: P[k], next: P[k + 1], prev: P[k - 1], after: P[k + 2] };
  }

  /* ---------------- bills ---------------- */
  const BILL_OFTEN = ['weekly', 'biweekly', 'semimonthly', 'monthly', 'quarterly', 'semiannual', 'yearly', 'once'];
  const OFTEN_LABEL = { weekly: 'Weekly', biweekly: 'Every 2 weeks', semimonthly: 'Twice a month', monthly: 'Monthly',
    quarterly: 'Every 3 months', semiannual: 'Every 6 months', yearly: 'Yearly', once: 'Once' };
  const CYCLE = { quarterly: 3, semiannual: 6, yearly: 12 };

  /** Every due date of bill b in [a, z]. b = {often, day, day2, first (ISO), ends (ISO)}. */
  function dueDates(b, a, z) {
    const first = b.first ? dn(b.first) : null;
    const ends = b.ends && b.often !== 'once' ? dn(b.ends) : null;
    if (ends !== null && ends < z) z = ends;
    if (first !== null && first > a) a = first;
    const out = [];
    if (a > z) return out;
    if (b.often === 'once') { if (first !== null && first >= a && first <= z) out.push(first); return out; }
    if (b.often === 'weekly' || b.often === 'biweekly') {
      if (first === null) return out;
      const s = b.often === 'weekly' ? 7 : 14;
      for (let d = first + Math.ceil((a - first) / s) * s; d <= z; d += s) out.push(d);
      return out;
    }
    const day = b.day || (first !== null ? ymd(first).d : 1);
    const s = ymd(a), e = ymd(z);
    const f = first !== null ? ymd(first) : null;
    for (let i = ymIndex(s.y, s.m); i <= ymIndex(e.y, e.m); i++) {
      const y = Math.floor(i / 12), m = i % 12 + 1;
      if (CYCLE[b.often]) {
        if (!f) return out;
        if ((((i - ymIndex(f.y, f.m)) % CYCLE[b.often]) + CYCLE[b.often]) % CYCLE[b.often] !== 0) continue;
      }
      const days = b.often === 'semimonthly' ? [...new Set([mk(y, m, day), mk(y, m, b.day2 || 31)])] : [mk(y, m, day)];
      days.sort((x, w) => x - w).forEach(d => { if (d >= a && d <= z) out.push(d); });
    }
    return out;
  }
  /** Index (into sorted paydays P) of the check that pays a bill due on d. -1 if before P[0]. */
  function placeIndex(P, d, before) {
    let k = -1; for (let i = 0; i < P.length; i++) { if (P[i] <= d) k = i; else break; }
    return before ? k - 1 : k;
  }
  const isSetAside = b => !!(b.setAside && CYCLE[b.often]);
  /** Set aside per check for a big bill: (amount per year) / (checks per year). */
  const setAsidePerCheck = (b, freq) => r2(b.amount * (12 / CYCLE[b.often]) / CHECKS_PER_YEAR[freq]);

  /** Debt payments shown as bills: the minimum on the due day each month, or a BNPL plan's instalments.
   *  Ticked payments keep the amount that was logged. Unticked BNPL instalments share out what is left, in date
   *  order, so the last one is the smaller final payment. Returns [{due, amount, key, paid}]. */
  function debtPayments(d, a, z, s) {
    const out = [], pk = (s && s.paid) || {}, logged = {};
    ((s && s.payments) || []).forEach(p => { if (p.key) logged[p.key] = (logged[p.key] || 0) + (p.shown != null ? p.shown : p.amount); });
    const start = d.startDate ? dn(d.startDate) : null;
    if (d.bnpl) {
      // what is left is owed on the LAST unticked instalments (earlier ones were paid before, even if not ticked)
      const all = bnplDates(d).map(x => ({ x, key: `debt:${d.id}|${iso(x)}` }));
      const open = all.filter(o => !pk[o.key]);
      let left = r2(Math.max(0, d.balance));
      const m = Math.min(open.length, Math.ceil(left / d.bnpl.each - 1e-9));
      const owed = new Set(open.slice(open.length - m).map(o => o.key));
      all.forEach(({ x, key }) => {
        let amt, paid = !!pk[key];
        if (paid) amt = logged[key] || 0;
        else if (owed.has(key)) { amt = r2(Math.min(d.bnpl.each, left)); left = r2(left - amt); }
        else return;
        if (x >= a && x <= z) out.push({ due: x, amount: amt, key, paid });
      });
      return out;
    }
    dueDates({ often: 'monthly', day: d.due || 1, first: start !== null ? iso(start) : null }, a, z).forEach(x => {
      const key = `debt:${d.id}|${iso(x)}`;
      if (pk[key]) out.push({ due: x, amount: logged[key] || 0, key, paid: true });
      else if (d.balance > 0.005) out.push({ due: x, amount: r2(Math.min(d.min, d.balance)), key, paid: false });
    });
    return out;
  }
  /** All instalment dates of a BNPL plan: first + k steps, k < n. */
  function bnplDates(d) {
    const p = d.bnpl, f = dn(p.first), out = [];
    for (let k = 0; k < p.n; k++) out.push(p.freq === 'monthly' ? mk(ymd(f).y, ymd(f).m + k, ymd(f).d) : f + k * (p.freq === 'weekly' ? 7 : 14));
    return out;
  }

  /* ---------------- one check ---------------- */
  /** Everything about the check starting at payday P[i]. s = app state. Returns lines + totals. */
  function checkDetail(s, P, i) {
    const start = P[i], next = P[i + 1];
    const lines = [];
    const lo = P[0], hi = P[P.length - 1] - 1;
    const pk = s.paid || {};
    for (const b of s.bills) {
      if (isSetAside(b)) {
        // the bill itself is paid from the pot; show it in the check that would hold it, not deducted
        dueDates(b, lo, hi).forEach(d => { if (placeIndex(P, d, b.before) === i)
          lines.push({ kind: 'potbill', bill: b, name: b.name, due: d, amount: b.amount, key: `bill:${b.id}|${iso(d)}`, paid: !!pk[`bill:${b.id}|${iso(d)}`], counted: 0 }); });
        const amt = setAsidePerCheck(b, s.pay.freq);
        lines.push({ kind: 'setaside', bill: b, name: b.name + ' set-aside', amount: amt, counted: amt });
        continue;
      }
      dueDates(b, lo, hi).forEach(d => { if (placeIndex(P, d, b.before) === i) {
        const key = `bill:${b.id}|${iso(d)}`;
        lines.push({ kind: 'bill', bill: b, name: b.name, due: d, amount: b.amount, key, paid: !!pk[key], counted: b.amount });
      } });
    }
    for (const d of s.debts) {
      if (s.bills.some(b => b.debtId === d.id)) continue;      // a bill linked to this debt stands in for its minimum
      debtPayments(d, lo, hi, s).forEach(x => { if (placeIndex(P, x.due, d.payBefore) === i)
        lines.push({ kind: 'debt', debt: d, name: d.name + (d.bnpl ? ' instalment' : ' minimum'), due: x.due, amount: x.amount, key: x.key, paid: x.paid, counted: x.amount }); });
    }
    const ck = (s.checks || {})[iso(start)] || {};
    const reset = ck.reset || null;                          // the buyer typed a bank balance in this check (catch-up)
    if (reset) {
      const gone = new Set(reset.gone), late = new Set(reset.late);
      const have = new Set(lines.map(l => l.key));
      (reset.added || []).forEach(a => { const l = !have.has(a.key) && storedLine(s, a); if (l) lines.push(Object.assign(l, { counted: l.amount })); });
      lines.forEach(l => {
        if (l.kind === 'setaside') l.counted = 0;             // covered by reset.pot
        else if (gone.has(l.key)) l.counted = l.paid ? 0 : l.amount;   // the balance already has it, unless it's unticked again
        else if (l.kind === 'potbill') l.counted = late.has(l.key) ? l.amount : 0;
        if (late.has(l.key) && !l.paid) l.late = true;
      });
    }
    lines.sort((a, b) => (a.due ?? 1e9) - (b.due ?? 1e9));
    const usual = s.pay.amount;
    const payAmt = ck.amount != null ? ck.amount : usual;
    const bills = r2(lines.reduce((t, l) => t + l.counted, 0));
    const extra = reset ? reset.extra : extraPerCheck(s);
    const save = reset ? reset.save : s.pay.save || 0;
    const pot = reset ? reset.pot : 0;
    const carried = reset ? 0 : ck.carried || 0;
    const spends = (s.spends || []).filter(x => { const t = dn(x.date); return t >= start && t < next; });
    const inBalance = new Set(reset ? reset.spends : []);     // logged before the balance was typed: it's in the balance
    const spent = r2(spends.reduce((t, x) => t + (inBalance.has(x.id) ? 0 : x.amount), 0));
    const base = reset ? reset.balance + (reset.payLate ? payAmt : 0) : payAmt + carried;
    const plan = r2(base - bills - save - extra - pot);
    return { start, next, pay: payAmt, usual, payEntered: ck.amount != null, carried, lines, bills, save, extra, pot, reset, spends, spent, plan, left: r2(plan - spent) };
  }
  /** A bill or debt payment kept by a catch-up, as a check line. null if its bill or debt was deleted. */
  function storedLine(s, a) {
    const bill = a.bill && s.bills.find(b => b.id === a.bill), debt = a.debt && s.debts.find(d => d.id === a.debt);
    if (!bill && !debt) return null;
    return Object.assign({ kind: a.kind, name: a.name, due: a.due, amount: a.amount, key: a.key, paid: !!(s.paid || {})[a.key] }, bill ? { bill } : { debt });
  }
  const extraPerCheck = s => r2((s.plan.extra || 0) * 12 / CHECKS_PER_YEAR[s.pay.freq]);

  /** The Today screen's numbers for day t. */
  function today(s, t) {
    const c0 = checkAt(s.pay, t);
    const P = paydays(s.pay, c0.start - 130, c0.start + 340);
    const i = P.indexOf(c0.start);
    const cur = checkDetail(s, P, i);
    // a late bill from an earlier catch-up stays until it's ticked; its money was kept aside then, so it isn't counted again
    Object.keys(s.checks || {}).filter(k => k < iso(cur.start) && s.checks[k].reset).forEach(k => {
      const r = s.checks[k].reset;
      (r.lateLines || []).forEach(a => { const l = !cur.lines.some(x => x.key === a.key) && storedLine(s, a);
        if (l && !l.paid) cur.lines.unshift(Object.assign(l, { counted: 0, late: true })); });
    });
    const prev = checkDetail(s, P, i - 1);
    const nxt = checkDetail(s, P, i + 1);
    const dleft = cur.next - t;                       // today up to the day before payday
    const perDay = Math.floor(cur.left / dleft);
    // "next paycheck is tight": it leaves less than 0, or under a quarter of the usual money per day
    // (the average of the next 6 checks). The fix moves the smallest bill that solves it one check earlier.
    const ahead = []; for (let k = 1; k <= 6; k++) { const c = checkDetail(s, P, i + k); ahead.push(c.plan / (c.next - c.start)); }
    const mean = ahead.reduce((u, v) => u + v, 0) / ahead.length;
    const nd = nxt.next - nxt.start;
    const okPlan = p => p >= 0 && !(mean > 0 && p / nd < mean * 0.25);
    const tight = !okPlan(nxt.plan);
    let fix = null;
    if (tight) {
      const movable = nxt.lines.filter(l => ((l.kind === 'bill' && !l.bill.before) || (l.kind === 'debt' && !l.debt.payBefore)) && !l.paid)
        .filter(l => cur.left - l.amount >= 0).sort((a, b) => a.amount - b.amount);
      fix = movable.find(l => okPlan(nxt.plan + l.amount)) || movable[movable.length - 1] || null;
    }
    return { t, cur, prev, nxt, dleft, perDay: Math.max(0, perDay), over: perDay < 0 ? r2(-cur.left) : 0, rawPerDay: perDay,
      canSpend: r2(cur.plan), tight, nxtLeft: nxt.plan, fix, prevLeft: prev.left };
  }

  /* ---------------- payoff engine ---------------- */
  /** Months a BNPL cadence hits month (y, m), continuing past the plan's end (used for roll-over). */
  function cadenceCount(p, y, m) {
    if (p.freq === 'monthly') return 1;
    const step = p.freq === 'weekly' ? 7 : 14, f = dn(p.first), a = mk(y, m, 1), z = mk(y, m, 31);
    const k0 = Math.ceil((a - f) / step); let c = 0;
    for (let d = f + k0 * step; d <= z; d += step) c++;
    return c;
  }
  /**
   * debts: [{id, bal, apr, min, promoApr, promoEnd (ISO), start (ISO; balance appears that month), bnpl:{each, freq, first, dates:[ISO unpaid]}, due0}]
   * opts: {strat: snowball|avalanche|custom|minimums, extra, custom:[ids], lumps:[{ym, amount}], start:'YYYY-MM',
   *        skipFirstInterest (month 0 already has its interest), max}
   * Returns {order, months, end:{y,m}|null, never, totalInt, intEach{id}, paidOff{id:{y,m}}, curve[], rows[]}.
   */
  function simulate(debtsIn, opts) {
    const o = Object.assign({ strat: 'avalanche', extra: 0, custom: [], lumps: [], max: 600 }, opts);
    const st = ymParse(o.start);
    const D = debtsIn.map(d => Object.assign({}, d, {
      bal: d.start && ymOf(dn(d.start)) > o.start ? 0 : Math.max(0, d.bal),
      startIdx: d.start && ymOf(dn(d.start)) > o.start ? ymIndex(ymd(dn(d.start)).y, ymd(dn(d.start)).m) - ymIndex(st.y, st.m) : 0,
      bnplByMonth: null,
    }));
    D.forEach(d => { if (d.bnpl) { d.bnplByMonth = {}; (d.bnpl.dates || []).forEach(x => {
      const k = Math.max(0, ymIndex(ymd(dn(x)).y, ymd(dn(x)).m) - ymIndex(st.y, st.m));
      d.bnplByMonth[k] = (d.bnplByMonth[k] || 0) + 1; });
      d.bnplLast = Math.max(-1, ...Object.keys(d.bnplByMonth).map(Number)); } });
    const keyBal = d => d.bal > 0 ? d.bal : d.startBal || d.bal;
    D.forEach((d, i) => { d.i = i; d.startBal = d.startIdx > 0 ? Math.max(0, debtsIn[i].bal) : d.bal; d.dead = d.startIdx === 0 && d.bal <= 0.005; });
    let order;
    if (o.strat === 'snowball') order = D.slice().sort((a, b) => keyBal(a) - keyBal(b) || a.i - b.i);
    else if (o.strat === 'avalanche') order = D.slice().sort((a, b) => curRate(b, st, 0) - curRate(a, st, 0) || keyBal(a) - keyBal(b) || a.i - b.i);
    else if (o.strat === 'custom') { const pos = id => { const k = o.custom.indexOf(id); return k < 0 ? 1e6 : k; };
      order = D.slice().sort((a, b) => pos(a.id) - pos(b.id) || keyBal(a) - keyBal(b) || a.i - b.i); }
    else order = D.slice();
    const roll = o.strat !== 'minimums';
    const lumps = {}; if (roll) (o.lumps || []).forEach(l => { const p = ymParse(l.ym);
      const k = ymIndex(p.y, p.m) - ymIndex(st.y, st.m); if (k >= 0) lumps[k] = (lumps[k] || 0) + (+l.amount || 0); });
    const intEach = {}, paidOff = {}, paidEach = {}; D.forEach(d => { intEach[d.id] = 0; paidEach[d.id] = 0; if (d.bal <= 0.005 && d.startIdx === 0) paidOff[d.id] = null; });
    const rows = [], curve = [];
    let totalInt = 0, totalPaid = 0, k = 0, lastPay = -1;
    const alive = () => D.some(d => d.bal > 0.005 || d.startIdx > k);
    while (k < o.max && alive()) {
      const ym = ymAdd(st.y, st.m, k);
      const row = { y: ym.y, m: ym.m, debts: {} };
      let budget = roll ? (+o.extra || 0) + (lumps[k] || 0) : 0;
      const req = {};
      for (const d of D) {
        if (d.startIdx === k && k > 0) d.bal = d.startBal;
        const active = k >= d.startIdx && !d.dead;
        const rate = curRate(d, st, k);
        const int = active && d.bal > 0.005 && !(k === 0 && o.skipFirstInterest) ? r2(d.bal * rate / 1200) : 0;
        const owed = r2(d.bal + int);
        d.int = int; d.owed = owed;
        let need = 0, contrib = 0;
        if (active) {
          if (d.bnpl) {
            const n = d.bnplByMonth[k] || 0;
            need = n * d.bnpl.each;
            contrib = k > d.bnplLast ? cadenceCount(d.bnpl, ym.y, ym.m) * d.bnpl.each : need;
          } else {
            need = k === 0 && d.due0 != null ? d.due0 : d.min;
            contrib = need;
          }
        }
        // a debt paid off before this month keeps its payment in the budget (roll-over)
        req[d.id] = r2(Math.min(need, owed));
        budget += roll ? contrib : 0;
        totalInt += int; intEach[d.id] += int;
      }
      let pool = roll ? budget : 0;
      for (const d of D) { const p = req[d.id]; d.bal = r2(d.owed - p); if (roll) pool = r2(pool - p); row.debts[d.id] = { int: d.int, pay: p }; }
      if (roll) for (const d of order) { if (pool <= 0.005) break; if (d.bal > 0.005 && k >= d.startIdx) { const p = r2(Math.min(pool, d.bal)); d.bal = r2(d.bal - p); pool = r2(pool - p); row.debts[d.id].pay = r2(row.debts[d.id].pay + p); } }
      let paidThis = 0;
      for (const d of D) { row.debts[d.id].bal = d.bal; paidThis += row.debts[d.id].pay; paidEach[d.id] += row.debts[d.id].pay;
        if (d.bal <= 0.005 && k >= d.startIdx && paidOff[d.id] === undefined) { d.bal = 0; paidOff[d.id] = { y: ym.y, m: ym.m, k }; } }
      if (paidThis > 0) lastPay = k;
      totalPaid += paidThis;
      row.total = r2(D.reduce((t, d) => t + d.bal, 0));
      row.unused = roll ? Math.max(0, pool) : 0;
      rows.push(row); curve.push(row.total);
      k++;
    }
    const never = alive();
    let end = null;
    if (!never) { const last = Object.values(paidOff).filter(Boolean).sort((a, b) => b.k - a.k)[0]; end = last ? { y: last.y, m: last.m } : null; }
    Object.keys(intEach).forEach(id => { intEach[id] = r2(intEach[id]); paidEach[id] = r2(paidEach[id]); });
    return { order: order.map(d => d.id), months: never ? null : (end ? ymIndex(end.y, end.m) - ymIndex(st.y, st.m) + 1 : 0), end, never,
      totalInt: r2(totalInt), totalPaid: r2(totalPaid), intEach, paidEach, paidOff, curve, rows };
  }
  /** APR for month k of the plan: the promo APR while the month starts before the promo end date. */
  function curRate(d, st, k) {
    if (d.promoEnd) { const ym = ymAdd(st.y, st.m, k); if (mk(ym.y, ym.m, 1) < dn(d.promoEnd)) return +d.promoApr || 0; }
    return +d.apr || 0;
  }

  /** Engine input from the app's debts, starting this month (t). Month 0 has its interest already (accrued on
   *  the 1st by accrueInterest), and only this month's still-unpaid payments are required. */
  function planInput(s, t) {
    const a = mk(ymd(t).y, ymd(t).m, 1), z = mk(ymd(t).y, ymd(t).m, 31);
    return s.debts.filter(d => d.balance > 0.005 || (d.startDate && dn(d.startDate) > t)).map(d => {
      const x = { id: d.id, bal: d.balance, apr: d.apr, min: d.min, promoApr: d.promoApr, promoEnd: d.promoEnd || null, start: d.startDate || null };
      if (d.bnpl) {
        const dates = debtPayments(d, -1e7, 1e7, s).filter(p => !p.paid).map(p => iso(p.due));
        x.bnpl = { each: d.bnpl.each, freq: d.bnpl.freq, first: d.bnpl.first, dates };
      } else if (!d.startDate || dn(d.startDate) <= a) {
        x.due0 = r2(debtPayments(d, a, z, s).filter(p => !p.paid).reduce((u, p) => u + p.amount, 0));
      }
      return x;
    });
  }
  function plan(s, t, over) {
    const o = Object.assign({ strat: s.plan.strat, extra: s.plan.extra, custom: s.plan.custom, lumps: s.plan.lumps, start: ymOf(t), skipFirstInterest: true }, over || {});
    return simulate(planInput(s, t), o);
  }

  /** Add each month's interest to the stored balances, for every month start passed since the last time.
   *  Returns the number of months added. Estimated: the buyer can type the statement balance any time. */
  function accrueInterest(s, t) {
    const now = ymOf(t); let n = 0;
    for (const d of s.debts) {
      if (!d.accruedTo) { d.accruedTo = now; continue; }
      let p = ymParse(d.accruedTo);
      while (ymKey(p.y, p.m) < now) {
        p = ymAdd(p.y, p.m, 1);
        if (d.balance > 0.005 && !d.bnpl && !(d.startDate && dn(d.startDate) > mk(p.y, p.m, 1))) {
          const rate = d.promoEnd && mk(p.y, p.m, 1) < dn(d.promoEnd) ? (+d.promoApr || 0) : (+d.apr || 0);
          const int = r2(d.balance * rate / 1200);
          d.balance = r2(d.balance + int); d.intPaid = r2((d.intPaid || 0) + int); n++;
        }
      }
      d.accruedTo = now;
    }
    return n;
  }

  /** Promo check: will the debt be paid off before its 0% (or low-rate) promo ends under this plan? */
  function promoStatus(d, pl, t) {
    if (!d.promoEnd || !(d.balance > 0.005)) return null;
    const end = dn(d.promoEnd);
    if (end <= t) return { ended: true };
    const po = pl.paidOff[d.id];
    const ok = po && mk(po.y, po.m, 1) < end;
    let n = 0; const t0 = ymd(t); while (mk(t0.y, t0.m + n, 1) < end) n++;
    n = Math.max(1, n);
    return { ended: false, ok: !!ok, perMonth: r2(Math.ceil(d.balance / n * 100) / 100), months: n };
  }

  const api = { DAY, r2, dim, mk, dn, iso, ymd, dow, ymKey, ymOf, ymParse, ymAdd, ymIndex, localToday,
    STEP, CHECKS_PER_YEAR, PAY_LABEL, BILL_OFTEN, OFTEN_LABEL, CYCLE,
    paydays, checkAt, dueDates, placeIndex, isSetAside, setAsidePerCheck, debtPayments, bnplDates,
    checkDetail, extraPerCheck, today, simulate, cadenceCount, curRate, planInput, plan, accrueInterest, promoStatus };
  root.SMEngine = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
