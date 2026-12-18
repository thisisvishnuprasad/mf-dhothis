/* MF DHOTHIS collections: the sums and the bank-statement reading.
   Used by collections.html in the browser. Kept in its own file so it can be tested. */
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make();
  else root.Core = make();
})(this, function () {
  "use strict";

  const pad = n => String(n).padStart(2, "0");
  const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const clean = s => String(s ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
  const MONTHS = { jan:1, feb:2, mar:3, apr:4, may:5, jun:6, jul:7, aug:8, sep:9, sept:9, oct:10, nov:11, dec:12 };

  /* ---------- reading numbers and dates from a bank statement ---------- */
  function toNum(v) {
    if (typeof v === "number") return v;
    let s = clean(v);
    if (!s || s === "-") return 0;
    const neg = /^\(.*\)$/.test(s) || /^-/.test(s);
    s = s.replace(/(cr|dr|inr|rs\.?|₹)/gi, "").replace(/[(),\s]/g, "").replace(/^-/, "");
    const n = Number(s);
    return isFinite(n) ? (neg ? -n : n) : NaN;
  }
  function toDate(v) {
    if (v instanceof Date && !isNaN(v)) return ymd(v);
    if (typeof v === "number" && v > 20000 && v < 80000) { // Excel day number
      const d = new Date(Date.UTC(1899, 11, 30) + v * 86400000);
      return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
    }
    const s = clean(v).replace(/\s+\d{1,2}:\d{2}(:\d{2})?(\s*[ap]m)?$/i, "");
    let m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return m[1] + "-" + pad(m[2]) + "-" + pad(m[3]);
    if ((m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/))) {
      const y = m[3].length === 2 ? "20" + m[3] : m[3];
      return y + "-" + pad(m[2]) + "-" + pad(m[1]); // Indian banks: day first
    }
    if ((m = s.match(/^(\d{1,2})[\s\-\/]*([a-z]{3,4})[a-z]*[\s\-\/,]*(\d{2,4})$/i)) && MONTHS[m[2].toLowerCase()]) {
      const y = m[3].length === 2 ? "20" + m[3] : m[3];
      return y + "-" + pad(MONTHS[m[2].toLowerCase()]) + "-" + pad(m[1]);
    }
    return "";
  }

  /* ---------- finding the columns of a statement ---------- */
  const H = {
    date: /^(txn|tran|transaction|value)?\s*(posting\s*)?date\b|^date$/i,
    narr: /narration|description|particulars|remarks|transaction\s*details|details/i,
    credit: /credit|deposit|\bcr\b/i,
    debit: /debit|withdraw|\bdr\b/i,
    amount: /^amount|amount\s*\(?(inr|rs)?\)?$/i,
    drcr: /^(dr\s*\/\s*cr|cr\s*\/\s*dr|type|dr\/cr|cr\/dr)$/i,
    ref: /ref|chq|cheque|utr/i
  };
  function detectColumns(rows) {
    for (let r = 0; r < Math.min(rows.length, 60); r++) {
      const head = (rows[r] || []).map(c => clean(c));
      const find = (re, not) => head.findIndex((h, i) => h && re.test(h) && !(not || []).includes(i));
      const date = find(H.date);
      const narr = find(H.narr);
      if (date < 0 || narr < 0) continue;
      let credit = head.findIndex(h => h && H.credit.test(h) && !H.debit.test(h) && !/balance/i.test(h));
      const debit = head.findIndex(h => h && H.debit.test(h) && !H.credit.test(h) && !/balance/i.test(h));
      let amount = -1, drcr = -1;
      if (credit < 0) {
        amount = head.findIndex(h => h && H.amount.test(h) && !/balance/i.test(h));
        drcr = head.findIndex(h => h && H.drcr.test(h));
        if (amount < 0) continue;
      }
      const ref = head.findIndex((h, i) => h && H.ref.test(h) && i !== narr && i !== date);
      return { headerRow: r, date, narr, credit, debit, amount, drcr, ref, heads: head };
    }
    return null;
  }

  /* every money-in line of a statement, as {date, narr, amount, ref} */
  function credits(rows, map) {
    const out = [];
    for (let r = map.headerRow + 1; r < rows.length; r++) {
      const row = rows[r] || [];
      const date = toDate(row[map.date]);
      if (!date) continue;
      let amt = 0;
      if (map.credit >= 0) amt = toNum(row[map.credit]);
      else if (map.amount >= 0) {
        const a = toNum(row[map.amount]);
        const t = map.drcr >= 0 ? clean(row[map.drcr]).toLowerCase() : "";
        const raw = clean(row[map.amount]).toLowerCase();
        if (t.startsWith("cr") || /cr$/.test(raw)) amt = Math.abs(a);
        else if (!t && !/dr$/.test(raw) && a > 0 && map.drcr < 0) amt = a;
      }
      if (!(amt > 0)) continue;
      // a line can spread over the next rows (narration carried on) — join them
      let narr = clean(row[map.narr]);
      for (let k = r + 1; k < rows.length; k++) {
        const nx = rows[k] || [];
        if (toDate(nx[map.date]) || !clean(nx[map.narr])) break;
        const hasMoney = [map.credit, map.debit, map.amount].some(i => i >= 0 && clean(nx[i]));
        if (hasMoney) break;
        narr += " " + clean(nx[map.narr]);
      }
      out.push({ date, narr, amount: Math.round(amt * 100) / 100, ref: map.ref >= 0 ? clean(row[map.ref]) : "" });
    }
    return out;
  }

  /* ---------- who sent the money ---------- */
  const NOISE = new Set(("neft imps upi rtgs inb mob mobile net banking netbanking ib by to from transfer trf tfr fund funds cr dr credit debit " +
    "p2a p2m p2p ach nach ecs clg chq cheque cash dep deposit int interest payment paid pymt pay ref utr txn trn ft " +
    "icici sbi hdfc axis kotak federal canara indian south bank ltd na nil ok sent received rev reversal " +
    "the of and a/c ac acct account cms ib/neft from: to: inft yesb yes paytm gpay phonepe bhim google").split(" "));
  function senderOf(narr) {
    const s = clean(narr).replace(/[A-Z]{4}0[A-Z0-9]{6}/gi, " ").replace(/[^\s\/|]+@[^\s\/|]+/g, " ");
    const parts = s.split(/[\/\-:|*#]+|\s{2,}/).map(clean).filter(Boolean);
    let best = "";
    for (const p of parts) {
      const w = p.split(/\s+/).filter(x => /[a-z]/i.test(x) && !/\d{3,}/.test(x) && !NOISE.has(x.toLowerCase()));
      const t = w.join(" ");
      if (t.replace(/[^a-z]/gi, "").length >= 3 && t.length > best.length) best = t;
    }
    return best.toUpperCase();
  }
  const STOP = new Set("p pvt private ltd limited llp the and co company & m s m/s silks silk sarees saree textiles textile tex fabrics fabric trading weddings wedding centre center mall fashion fashions designs design stores store".split(" "));
  const sig = s => clean(s).toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(" ").filter(w => w.length > 1 && !STOP.has(w));
  const allw = s => clean(s).toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(" ").filter(w => w.length > 1);
  const keyOf = s => clean(s).toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();

  function closeWord(a, b) {
    if (a === b) return 1;
    if (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a))) return 0.8;
    if (a.length >= 5 && b.length >= 5) { // one letter off
      let i = 0; while (i < a.length && a[i] === b[i]) i++;
      if (a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1)) return 0.7;
    }
    return 0;
  }
  function nameScore(sender, party) {
    const S = sig(sender), P = sig(party);
    if (!S.length || !P.length) {
      const A = allw(sender), B = allw(party);
      const hit = A.filter(w => B.includes(w)).length;
      return hit ? hit / Math.max(A.length, B.length) * 0.6 : 0;
    }
    let got = 0;
    for (const p of P) got += Math.max(0, ...S.map(s => closeWord(s, p)));
    return got / P.length;
  }

  /* parties: [{firm, party, due, open:[amounts]}]; aliases: {KEY: {firm, party}} */
  function suggest(line, firms, parties, aliases) {
    const sender = senderOf(line.narr), key = keyOf(sender);
    const out = new Map();
    const add = (p, sc, why) => { const k = p.firm + "|" + p.party; const o = out.get(k); if (!o || o.score < sc) out.set(k, { firm: p.firm, party: p.party, score: sc, why }); };
    const al = aliases && aliases[key];
    for (const p of parties) {
      if (!firms.includes(p.firm)) continue;
      if (al && al.party === p.party && al.firm === p.firm) add(p, 2, "Matched before: " + sender);
      const ns = Math.max(nameScore(sender, p.party), nameScore(line.narr, p.party) * 0.9);
      const same = (p.open || []).some(a => Math.abs(a - line.amount) < 1) || Math.abs((p.due || 0) - line.amount) < 1;
      if (ns >= 0.5) add(p, ns + (same ? 0.3 : 0), same ? "Name and amount match" : "Name looks like " + sender);
      else if (same && ns > 0) add(p, 0.45 + ns, "Amount matches a bill");
    }
    return { sender, key, list: [...out.values()].sort((a, b) => b.score - a.score).slice(0, 4) };
  }

  /* ---------- what each party owes ----------
     bills: {firm, party, date, ref, amount, kind}  amount > 0 = owed, < 0 = credit note / advance
     pays:  {firm, party, date, amount, bank, kind} amount > 0 = money received (or discount / TDS written off) */
  function ledger(bills, pays, asOf) {
    const today = asOf || ymd(new Date());
    const days = d => Math.round((Date.parse(today) - Date.parse(d)) / 86400000);
    const map = new Map();
    const get = (f, p) => { const k = f + "|" + p; if (!map.has(k)) map.set(k, { firm: f, party: p, debits: [], credit: 0, lastPay: null, billed: 0, paid: 0 }); return map.get(k); };
    for (const b of bills) {
      const a = Number(b.amount) || 0, e = get(b.firm, b.party);
      if (a > 0) { e.debits.push({ date: b.date, ref: b.ref, amount: a, left: a, kind: b.kind }); e.billed += a; }
      else e.credit += -a;
    }
    for (const p of pays) {
      const a = Number(p.amount) || 0, e = get(p.firm, p.party);
      e.credit += a; e.paid += a;
      if (p.kind !== "adjust" && (!e.lastPay || p.date > e.lastPay.date)) e.lastPay = { date: p.date, amount: a, bank: p.bank || "" };
    }
    const res = [];
    for (const e of map.values()) {
      e.debits.sort((a, b) => a.date.localeCompare(b.date) || String(a.ref).localeCompare(String(b.ref), undefined, { numeric: true }));
      let c = e.credit;
      for (const d of e.debits) { const t = Math.min(d.left, c); d.left -= t; c -= t; }
      const unpaid = e.debits.filter(d => d.left > 0.5).map(d => ({ ...d, left: Math.round(d.left * 100) / 100, age: days(d.date) }));
      const due = Math.round((unpaid.reduce((s, d) => s + d.left, 0) - c) * 100) / 100;
      const b = { d30: 0, d60: 0, d90: 0, d180: 0, over: 0 };
      for (const d of unpaid) b[d.age <= 30 ? "d30" : d.age <= 60 ? "d60" : d.age <= 90 ? "d90" : d.age <= 180 ? "d180" : "over"] += d.left;
      res.push({ firm: e.firm, party: e.party, due, advance: Math.round(c * 100) / 100, buckets: b, unpaid,
        oldest: unpaid[0] ? unpaid[0].date : "", oldestAge: unpaid[0] ? unpaid[0].age : 0, lastPay: e.lastPay });
    }
    return res.sort((a, b) => b.due - a.due);
  }

  /* id for one statement line, so uploading overlapping statements never counts a payment twice */
  function lineId(account, l) {
    const s = account + "|" + l.date + "|" + l.amount.toFixed(2) + "|" + keyOf(l.narr) + "|" + (l.ref || "");
    let h1 = 0x811c9dc5, h2 = 0x1234567;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 ^ c, 2246822519); }
    return "b" + (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
  }

  return { toNum, toDate, detectColumns, credits, senderOf, suggest, ledger, lineId, keyOf, nameScore, ymd };
});
