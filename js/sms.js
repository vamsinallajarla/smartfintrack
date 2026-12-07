/* SMS inbox: bank SMS forwarded from the phone land in the `inbox` collection as raw text.
   They are parsed here, classified with the same rules as statement import, and shown for review. */
const SMS_MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function smsDate(t, at) {
  let m;
  const mk = (y, mo, d) => { y = Number(y); if (y < 100) y += 2000; return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`; };
  if ((m = t.match(/\b(\d{1,2})-([A-Za-z]{3})[a-z]*-(\d{2,4})\b/)) && SMS_MON[m[2].toLowerCase()]) return mk(m[3], SMS_MON[m[2].toLowerCase()], m[1]);
  if ((m = t.match(/\b(\d{1,2})([A-Za-z]{3})(\d{2,4})\b/)) && SMS_MON[m[2].toLowerCase()]) return mk(m[3], SMS_MON[m[2].toLowerCase()], m[1]);
  if ((m = t.match(/\b(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})\b/))) return mk(m[3], m[2], m[1]); // India: dd/mm/yyyy
  const d = at ? new Date(at) : new Date();
  return isNaN(d) ? new Date().toISOString().slice(0, 10) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
// time of the payment: from the SMS text if it has one (14:35, 2:35 PM), else when the SMS reached the app
function smsTime(t, at) {
  const m = String(t).match(/\b(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?(?!\d)/);
  if (m) { let h = +m[1]; const mi = +m[2], ap = (m[3] || "").toLowerCase(); if (ap === "pm" && h < 12) h += 12; if (ap === "am" && h === 12) h = 0; if (h < 24 && mi < 60) return `${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}`; }
  const d = at ? new Date(at) : new Date(); const x = isNaN(d) ? new Date() : d;
  return `${String(x.getHours()).padStart(2, "0")}:${String(x.getMinutes()).padStart(2, "0")}`;
}
// every category, grouped; the value carries its type ("transfer:Investment") so picking a category also sets the type
const smsAllCats = (sel) => [["Expense", EXPENSE_CATS, "expense"], ["Income", INCOME_CATS, "income"], ["Transfer / investment", XFER_CATS, "transfer"]]
  .map(([l, list, ty]) => `<optgroup label="${l}">${list.map((c) => `<option value="${ty}:${esc(c)}"${sel === ty + ":" + c ? " selected" : ""}>${esc(c)}</option>`).join("")}</optgroup>`).join("");
const smsSplit = (v) => { const i = String(v).indexOf(":"); return [String(v).slice(0, i), String(v).slice(i + 1)]; };
function smsParse(text, at) {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  if (!t || /\b(otp|one[- ]time password|verification code)\b|mandate|autopay|scheduled|cancel+ed|please ensure/i.test(t)) return null;
  const am = t.match(/(?:Rs\.?|INR|₹)\s*([\d,]+(?:\.\d{1,2})?)/i) || t.match(/\b(?:debit|credit)(?:ed)?\s+(?:by|with|for)\s*([\d,]+(?:\.\d{1,2})?)/i);
  if (!am) return null;
  const amount = Number(am[1].replace(/,/g, ""));
  const core = t.replace(/\s*(?:To dispute|Not you\?|If not you|SMS BLOCK|Call \d).*$/i, ""), isCC = /(?:credit\s*)?card\s+(?:no\.?\s*)?(?:[Xx*]+|ending(?:\s+(?:with|in))?\s*)\d{3,4}/i.test(t) && !/\b(?:debited|credited)\s+from\s+\S+\s+bank\s+a\/?c/i.test(t); // drop the dispute / helpline tail (its phone numbers are not references)
  const si = /standing instruction/i.test(t) && /executed|successful|processed/i.test(t) && !/fail|unsuccess|not (?:been )?(?:executed|processed)|insufficient|reject|declin/i.test(t);
  const inIdx = t.search(/\b(credited|credit(?!\s*card)|received|deposited|refund(?:ed)?)\b/i), outIdx = t.search(/\b(debited|debit|sent|spent|withdrawn|paid|purchase|transferred)\b/i);
  if (!(amount > 0) || (inIdx < 0 && outIdx < 0 && !si)) return null;
  const dir = si ? "out" : inIdx >= 0 && (outIdx < 0 || inIdx < outIdx) ? "in" : "out";
  const bank = /kotak/i.test(t) ? "Kotak" : /axis/i.test(t) ? "Axis" : /\bsbi\b/i.test(t) ? "SBI" : /icici/i.test(t) ? "ICICI" : /hdfc/i.test(t) ? "HDFC" : /\bidfc/i.test(t) ? "IDFC" : /\byes bank/i.test(t) ? "Yes Bank" : /\bindusind/i.test(t) ? "IndusInd" : /\brbl\b/i.test(t) ? "RBL" : /\bfederal/i.test(t) ? "Federal" : /\bamex|american express/i.test(t) ? "Amex" : /standard chartered/i.test(t) ? "SC" : /\bhsbc/i.test(t) ? "HSBC" : /\bciti/i.test(t) ? "Citi" : /\bau (?:small finance|bank)/i.test(t) ? "AU" : /\bcanara/i.test(t) ? "Canara" : /\bpnb\b|punjab national/i.test(t) ? "PNB" : /bank of baroda|\bbob\b/i.test(t) ? "BOB" : /\bunion bank/i.test(t) ? "Union" : "Bank";
  const am2 = t.match(/(?:[Xx*]{1,}|\bXX)(\d{3,4})\b/) || t.match(/\b(?:a\/?c|acct|account)\s*(?:no\.?)?\s*(\d{3,4})\b/i) || t.match(/\bcard\s*(?:no\.?\s*)?(?:ending(?:\s+(?:with|in))?\s*)?(\d{4})\b/i);
  const digits = am2 ? am2[1] : "";
  const own = digits && !isCC ? (data.accounts || []).find((a) => String(a.match || "").split(/[,;\n]/).some((x) => x.trim().length >= 3 && x.trim().endsWith(digits.slice(-3)))) : null;
  const cands = isCC && digits ? (data.cards || []).filter((c) => String(c.last4) === digits.slice(-4)) : [], card = cands.find((c) => String(c.name || "").toLowerCase().includes(bank.toLowerCase())) || cands[0] || null;
  const account = card ? card.name : own ? own.name : isCC ? `${bank} card${digits ? " ••" + digits : ""}` : digits ? `${bank} ••${digits}` : bank;
  const ref = (core.match(/(?:ref(?:erence)?\s*(?:no\.?|#)?\s*:?|UPI:|IMPS Ref#)\s*([A-Za-z0-9\/]*?\d{9,}[A-Za-z0-9\/]*)/i) || [])[1] || (core.match(/\b(\d{10,12})\b/) || [])[1] || "";
  const refNum = (ref.match(/\d{9,}/) || [""])[0];
  const mode = /\bUPI\b/i.test(t) ? "UPI" : /\bIMPS\b/i.test(t) ? "IMPS" : /\bNEFT\b/i.test(t) ? "NEFT" : /\bRTGS\b/i.test(t) ? "RTGS" : /\bATM\b/i.test(t) ? "ATM" : /\bcard\b/i.test(t) ? "Card" : "Bank";
  let cp = "", m;
  if (!si && (m = core.match(/\b\d{1,2}[-\/](?:[A-Za-z]{3}|\d{1,2})[-\/]\d{2,4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?\s+(?:at|for|towards)\s+(?:UPI[-\/]\d+[-\/])?(.+?)(?:\.\s|\.$|$)/i))) cp = m[1]; // card alerts: "... on 03-Dec-26 for UPI-123-NAME." / "at SHOP."
  else if (si && (m = t.match(/\b(?:to|towards|in favou?r of|beneficiary)\s+(.+?)(?:\s+(?:on|dated|ref|from|has|a\/c|ac|executed|successfully|is|was)\b|[.;,]|$)/i))) cp = m[1];
  else if ((m = t.match(/\btrf to\s+(.+?)\s+ref/i))) cp = m[1];
  else if (dir === "out" && (m = t.match(/\bto\s+(.+?)\s+on\s+\d/i))) cp = m[1];
  else if (dir === "in" && (m = core.match(/\bfrom\s+(\S.*?)(?=\.\s|\.$|\s+(?:in your|on\s+\d|ref\b|upi\b)|$)/i))) cp = m[1];
  else if ((m = t.match(/;\s*(.+?)\s+(?:credited|debited)\b/i))) cp = m[1];
  else if ((m = t.match(/linked to mobile\s+(\S+?)-([A-Za-z ]+?)\s*\(/i))) cp = `mobile ${m[1]} ${m[2]}`;
  else if ((m = t.match(/(?:IMPS|NEFT|UPI)\/[A-Za-z0-9]+\/\d+\/(\S+)/i))) cp = m[1];
  else if ((m = t.match(/\bat\s+([A-Za-z0-9 .&'-]{3,30}?)\s+(?:on|using|via)\b/i))) cp = m[1];
  else if (dir === "out" && (m = core.match(/\bto\s+(\S.*?)(?=\.\s|\.$|\s+(?:ref\b|upi\b|on\s+\d|from\b)|$)/i))) cp = m[1];
  else if ((m = core.match(/\b(?:NEFT|RTGS|IMPS)[-\s]([A-Za-z0-9][A-Za-z0-9 .&'-]*?)(?=\.\s|\.$|\s+ref\b|$)/i))) cp = m[1];
  else if (dir === "in" && /\bint\.?\s?pd\b|interest (?:paid|credit)/i.test(core)) cp = "Int.Pd (interest credit)";
  cp = cp.replace(/\s+/g, " ").trim();
  const rev = /reversal|refund/i.test(t);
  if (rev) cp = cp.replace(/^(?:a\s+)?(?:refund|reversal)\s*(?:of\s+\S+\s*)?(?:from\s+)?/i, "").trim();
  const note = si ? `Standing instruction${cp ? " · " + cp : ""}${refNum ? " · ref " + refNum : ""}` : rev ? `${mode} refund${cp ? " from " + cp : " (reversal of txn)"}${refNum ? " · ref " + refNum : ""}` : mode === "ATM" && dir === "out" ? `ATM withdrawal${refNum ? " · ref " + refNum : ""}` : `${mode} ${dir === "in" ? "from" : "to"} ${cp || "unknown"}${refNum ? " · ref " + refNum : ""}`;
  return { date: smsDate(t, at), time: smsTime(t, at), type: si ? "expense" : dir === "in" ? "income" : "expense", dir, amount, note, account, file: account, category: si ? "Investment" : "Other", ref: refNum, raw: t, ...(si ? { si: true, noxf: true } : {}) };
}
// classify like a statement import: own accounts / phone numbers / salary vs other credits
function smsClassify(rows) {
  impMarkTransfers(rows);
  rows.forEach((r) => {
    if (r.si) { r.type = "expense"; r.category = "Investment"; } // standing instruction: debits the bank account, adds to a holding once linked
    else if (r.xfer) { r.type = "transfer"; r.category = r.xcat; }
    else r.category = impGuess(r.note, r.type);
  });
  return rows;
}
// learn from the ledger: same payee + direction as before -> same type/category
const payeeKey = (n) => {
  let s = String(n || "").replace(/\s*·\s*ref.*$/i, "").replace(/^(UPI|IMPS|NEFT|RTGS|ATM|Card|Bank)\s+(to|from)\s+/i, "").replace(/^(Paid|Pay|Payment|Sent|Send|Received|Transfer|Transferred|Money)\s+(to|from)\s+/i, "").replace(/^Standing instruction\s*·?\s*/i, "");
  s = s.toUpperCase().replace(/[^A-Z ]/g, " ").replace(/\s+/g, " ").trim();
  return !s || s === "UNKNOWN" || /^X+$/.test(s.replace(/ /g, "")) ? "" : s.split(" ").slice(0, 3).join(" ");
};
function smsLearned() {
  const m = new Map();
  (data.transactions || []).forEach((t) => {
    if (t.type === "adjust" || !t.category || t.category === "Other") return;
    const k = payeeKey(t.note); if (!k) return;
    const dir = t.dir || (t.type === "income" ? "in" : "out"), key = k + "|" + dir, v = t.type + ":" + t.category;
    const e = m.get(key) || { n: 0, c: {} }; e.n++; e.c[v] = (e.c[v] || 0) + 1; m.set(key, e);
  });
  return m;
}
let _learnC = { at: 0, m: null };
// category this payee had before (statement import / re-categorise): needs a clear majority of past entries of the same type
function learnedCategory(note, type) {
  if (typeof payeeKey !== "function") return "";
  const k = payeeKey(note); if (!k) return "";
  if (!_learnC.m || Date.now() - _learnC.at > 2000) _learnC = { at: Date.now(), m: smsLearned() };
  const e = _learnC.m.get(k + "|" + (type === "income" ? "in" : "out")); if (!e) return "";
  const [top, n] = Object.entries(e.c).sort((a, b) => b[1] - a[1])[0], [ty, cat] = smsSplit(top);
  return ty === type && n / e.n >= 0.75 ? cat : "";
}
function smsApplyLearned(parsed) {
  const L = smsLearned();
  parsed.forEach((r) => {
    if (r.si || r.xfer) return; // standing instructions and own-account transfers keep their rules
    const k = payeeKey(r.note), e = k && L.get(k + "|" + r.dir); if (!e) return;
    const [top, n] = Object.entries(e.c).sort((a, b) => b[1] - a[1])[0], share = n / e.n;
    const [ty, cat] = smsSplit(top);
    if (e.n >= 2 && share >= 0.75) { r.type = ty; r.category = cat; r.learned = true; r.auto = true; } // confident: no manual step
    else if (r.category === "Other" || (r.type === ty && r.category === cat)) { r.type = ty; r.category = cat; r.learned = true; }                // one example: pre-fill only
  });
}
function smsPending() {
  const items = (data.inbox || []).slice().sort((a, b) => String(a.at || "").localeCompare(String(b.at || "")));
  const parsed = [], bad = [];
  items.forEach((it) => { const r = smsParse(it.text, it.at); if (r) { r.id = it.id; parsed.push(r); } else bad.push(it); });
  smsClassify(parsed);
  smsApplyLearned(parsed);
  parsed.forEach((r) => { // category / note picked in the iPhone Shortcut win over the guess
    const it = items.find((x) => x.id === r.id) || {}, c = String(it.cat || "").trim();
    if (c) {
      if (EXPENSE_CATS.includes(c) && r.dir !== "in") { r.type = "expense"; r.category = c; r.auto = true; }
      else if (INCOME_CATS.includes(c) && r.dir === "in") { r.type = "income"; r.category = c; r.auto = true; }
      else if (XFER_CATS.includes(c)) { r.type = "transfer"; r.category = c; r.auto = true; }
    }
    if (it.note) r.note = String(it.note).trim().slice(0, 120);
  });
  const refsIn = (t) => (String(t.note || "") + " " + String(t.raw || "")).match(/\b\d{9,}\b/g) || [];
  const nb = (a) => String(a || "").toLowerCase().split(/[\s•·(]/)[0], sameBank = (a, b) => !nb(a) || !nb(b) || nb(a) === nb(b);
  parsed.forEach((r) => { // same amount + day + account entered within 30 min (bank SMS and a Quick Add for the same payment): hold, don't double-add
    const it = items.find((x) => x.id === r.id) || {}, at = Date.parse(it.at || "") || Date.now();
    r.dup2 = data.transactions.some((t) => t.src === "sms" && t.ts && Math.abs(Date.parse(t.ts) - at) <= 1800000 && Number(t.amount) === Number(r.amount) && t.date === r.date && sameBank(t.account, r.account) && !(r.ref && String(t.note || "").includes(r.ref)));
    if (!r.dup2) r.dup2 = data.transactions.some((t) => t.src !== "sms" && t.type !== "adjust" && Number(t.amount) === Number(r.amount) && (t.dir || (t.type === "income" ? "in" : "out")) === r.dir && Math.abs(Date.parse(t.date) - Date.parse(r.date)) <= 864e5 && sameBank(t.account, r.account) && !(r.ref && refsIn(t).length && !refsIn(t).includes(r.ref))); // same payment already typed in or imported from a statement
  });
  parsed.forEach((r) => { r.dup = r.ref && data.transactions.some((t) => String(t.note || "").includes(r.ref) || String(t.raw || "").includes(r.ref)); });
  return { parsed, bad };
}
window.smsCard = function () {
  if (!(data.inbox || []).length) return "";
  const { parsed, bad } = smsPending();
  const cats = (ty) => (ty === "income" ? INCOME_CATS : ty === "transfer" ? XFER_CATS : EXPENSE_CATS);
  return `<div class="card smsbox" id="smsBox"><h2 class="h2row">Pending from SMS (${parsed.length + bad.length}) <span><button type="button" class="ghost sm" id="smsAutoT" title="Add every new bank SMS straight to the ledger (unknown payees as Other); possible duplicates still wait here"></button> <button type="button" class="ghost sm" id="smsPopT" title="Pop up when a new bank SMS transaction arrives"></button> <button type="button" class="ghost sm" id="smsAll">Accept all</button> <button type="button" class="ghost sm" id="smsIgnoreAll">Ignore all</button></span></h2>
    <p class="muted sm">Read from your bank SMS. Own-account, phone-number, salary and refund rules are applied. Check, then accept.</p>
    <div class="scroll"><table><thead><tr><th></th><th>Date</th><th>Account</th><th>Details</th><th>Type</th><th>Category</th><th class="num">Amount</th><th></th></tr></thead><tbody>
    ${parsed.map((r) => `<tr data-sid="${esc(r.id)}"><td><input type="checkbox" data-sc${r.dup || r.dup2 ? "" : " checked"}></td><td>${esc(r.date)}</td><td>${esc(r.account)}</td><td class="impdesc" title="${esc(r.raw)}"><input data-sn class="snote" value="${esc(r.note)}" maxlength="120" placeholder="Note">${r.learned && !r.dup ? ' <span class="pill" title="Category taken from your earlier entries for this payee">learned</span>' : ""}${r.dup ? ' <span class="pill">already in ledger</span>' : r.dup2 ? ' <span class="pill" title="Same amount and account already in your ledger around this date (typed in, imported, or just added)">possible duplicate</span>' : ""}</td>
      <td><select data-st>${opts(["expense", "income", "transfer"], r.type)}</select></td><td><select data-sk>${smsAllCats(r.type + ":" + r.category)}</select></td>
      <td class="num ${r.dir === "in" ? "good" : ""}">${r.dir === "in" ? "+" : "−"}${fmt(r.amount)}</td><td><button class="del" data-sx title="Ignore">✕</button></td></tr>`).join("")}
    ${bad.map((it) => `<tr data-sid="${esc(it.id)}" class="dim"><td></td><td colspan="6" class="impdesc" title="${esc(it.text)}">Not a transaction: ${esc(String(it.text).slice(0, 90))}</td><td><button class="del" data-sx title="Ignore">✕</button></td></tr>`).join("")}
    </tbody></table></div></div>`;
};
window.smsBind = function (root) {
  const box = root.querySelector("#smsBox"); if (!box) return;
  const { parsed } = smsPending(), byId = Object.fromEntries(parsed.map((r) => [r.id, r]));
  const cats = (ty) => (ty === "income" ? INCOME_CATS : ty === "transfer" ? XFER_CATS : EXPENSE_CATS);
  box.querySelectorAll("tr[data-sid]").forEach((tr) => {
    const r = byId[tr.dataset.sid];
    const st = tr.querySelector("[data-st]"), sk = tr.querySelector("[data-sk]");
    if (st) st.onchange = () => { sk.innerHTML = smsAllCats(st.value + ":" + (st.value === "transfer" ? "Own account" : "Other")); };
    if (sk) sk.onchange = () => { st.value = smsSplit(sk.value)[0]; };
    tr.querySelector("[data-sx]").onclick = () => remove("inbox", tr.dataset.sid);
  });
  const accept = async (rows) => {
    for (const tr of rows) {
      const r = byId[tr.dataset.sid]; if (!r) continue;
      const [type, category] = smsSplit(tr.querySelector("[data-sk]").value);
      await add("transactions", { date: r.date, type, dir: r.dir, amount: r.amount, note: (tr.querySelector("[data-sn]")?.value || r.note).trim().slice(0, 120), category, account: r.account, time: r.time, src: "sms", raw: String(r.raw || "").slice(0, 300) });
      await remove("inbox", r.id);
    }
  };
  const autoT = box.querySelector("#smsAutoT"), autoLbl = () => { autoT.textContent = smsAutoAll() ? "⚡ Auto-add on" : "⚡ Auto-add off"; };
  autoLbl(); autoT.onclick = () => { try { localStorage.setItem("sft_smsauto", smsAutoAll() ? "off" : "on"); } catch {} autoLbl(); if (smsAutoAll()) smsAutoRun(); };
  const popT = box.querySelector("#smsPopT"), popOn = () => { try { return localStorage.getItem("sft_smspop") !== "off"; } catch { return true; } };
  popT.textContent = popOn() ? "🔔 Popup on" : "🔕 Popup off";
  popT.onclick = () => { try { localStorage.setItem("sft_smspop", popOn() ? "off" : "on"); } catch {} popT.textContent = popOn() ? "🔔 Popup on" : "🔕 Popup off"; if (popOn()) { smsSeen.clear(); window.smsPopupCheck(); } };
  box.querySelector("#smsAll").onclick = () => accept([...box.querySelectorAll("tr[data-sid]")].filter((tr) => tr.querySelector("[data-sc]")?.checked));
  box.querySelector("#smsIgnoreAll").onclick = async () => { if (!confirm("Ignore all pending SMS?")) return; for (const it of data.inbox.slice()) await remove("inbox", it.id); };
};

// ---- popup: a new bank-SMS transaction asks to be confirmed (and edited) right away ----
const smsSeen = new Set();
let smsPopTimer = null;
// SMS whose category was already chosen in the iPhone Shortcut go straight into the ledger (no second approval)
const smsAutoBusy = new Set();
const smsAutoAll = () => { try { return localStorage.getItem("sft_smsauto") !== "off"; } catch { return true; } }; // default: every readable SMS goes straight in
async function smsAutoRun() {
  const { parsed } = smsPending();
  for (const r of parsed.filter((x) => (x.auto || smsAutoAll()) && !x.dup2 && !smsAutoBusy.has(x.id))) {
    smsAutoBusy.add(r.id);
    try {
      if (!r.dup) await add("transactions", { date: r.date, type: r.type, dir: r.dir, amount: r.amount, note: String(r.note || "").trim().slice(0, 120), category: r.category, account: r.account, time: r.time, src: "sms", raw: String(r.raw || "").slice(0, 300) }, "sms_" + r.id);
      await remove("inbox", r.id);
    } catch (e) { console.error("auto-add failed", e); smsAutoBusy.delete(r.id); }
  }
}
window.smsPopupCheck = function () {
  clearTimeout(smsPopTimer);
  smsPopTimer = setTimeout(() => {
    smsAutoRun();
    try { if (localStorage.getItem("sft_smspop") === "off") return; } catch {}
    if (document.getElementById("smsPop") || document.getElementById("editModal")) return;
    const { parsed } = smsPending();
    const todo = parsed.filter((r) => !smsSeen.has(r.id) && !r.dup && !r.dup2 && !r.auto && !smsAutoAll());
    if (todo.length) smsPopupOpen(todo[0], todo.length);
  }, 900);
};
function smsPopupOpen(r, left) {
  const cats = (ty) => (ty === "income" ? INCOME_CATS : ty === "transfer" ? XFER_CATS : EXPENSE_CATS);
  const accs = [...new Set([r.account, ...(data.accounts || []).filter((a) => a.kind === "bank account").map((a) => a.name)])].filter(Boolean);
  const m = document.createElement("div"); m.id = "smsPop"; m.className = "modal smspop";
  m.innerHTML = `<form class="modal-box card"><div class="card-title"><h3>${r.si ? "Standing instruction" : r.dir === "in" ? "Money received" : "Money spent"} · ${fmt(r.amount)}</h3>${left > 1 ? `<span class="muted sm">${left} waiting</span>` : ""}</div>
    <p class="muted sm">New bank SMS · ${esc(r.date)} · ${esc(r.account)}</p>
    <div class="modal-grid">
      <label style="grid-column:1/-1">Category (sets the type: expense, income or transfer)<select name="cat">${smsAllCats(r.type + ":" + r.category)}</select></label>
      <label>Amount (₹)<input name="amount" type="number" step="0.01" min="0.01" value="${esc(r.amount)}" required></label>
      <label>Date<input name="date" type="date" value="${esc(r.date)}" required></label>
      <label>Time<input name="time" type="time" value="${esc(r.time || "")}"></label>
      <label style="grid-column:1/-1">Note<input name="note" maxlength="120" value="${esc(r.note)}" placeholder="What was this for?"></label>
      <label style="grid-column:1/-1">Account<select name="account">${opts(accs, r.account)}</select></label>
    </div>
    <details class="sm muted"><summary>Original SMS</summary><div style="margin-top:6px;white-space:pre-wrap">${esc(r.raw)}</div></details>
    <div class="modal-acts"><button type="button" class="ghost" data-later>Later</button><button type="button" class="ghost" data-ign>Ignore</button><button class="primary">Add to ledger</button></div></form>`;
  document.body.appendChild(m);
  const f = m.querySelector("form"), done = () => { m.remove(); window.smsPopupCheck(); };
  m.querySelector("[data-later]").onclick = () => { smsSeen.add(r.id); done(); };
  m.querySelector("[data-ign]").onclick = async () => { smsSeen.add(r.id); await remove("inbox", r.id); done(); };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const [ty, cat] = smsSplit(f.cat.value), amt = Number(f.amount.value);
    if (!(amt > 0)) return;
    smsSeen.add(r.id);
    await add("transactions", { date: f.date.value || r.date, type: ty, dir: ty === "income" ? "in" : ty === "expense" ? "out" : r.dir, amount: amt, note: f.note.value.trim().slice(0, 120), category: cat, account: f.account.value, time: f.time.value || r.time || "", src: "sms", raw: String(r.raw || "").slice(0, 300) });
    await remove("inbox", r.id);
    done();
  };
  setTimeout(() => f.note.focus(), 50);
}
window.smsParse = smsParse;
