/* Mobile look ("new look"): a separate screen layer over the same data and save functions.
   Off by default. Turn on with ?m2=1 (phone-sized screens) or ?m2=force (any width), off with ?m2=0.
   It only reads `data` and saves with add / update / remove, so ledger, SMS, balances and sync are unchanged. */
(function () {
  const KEY = "sft_m2";
  try { const q = new URLSearchParams(location.search).get("m2"); if (q === "1" || q === "force") localStorage.setItem(KEY, q); else if (q === "0") localStorage.removeItem(KEY); } catch {}
  const pref = () => { try { return localStorage.getItem(KEY) || ""; } catch { return ""; } };
  if (!pref()) return; // nothing is loaded or changed unless switched on

  const TINT = { Food: "#F5A524", Rent: "#A78BFA", Transport: "#7DD3FC", Utilities: "#FBBF24", Shopping: "#FF7BA8", Health: "#6EE7B7", Entertainment: "#C9F24D", Subscriptions: "#FF9F7A", "Personal exp": "#F59EFF", Investment: "#2AD1B4", Other: "#B8B2A7", Salary: "#0FA98F", Business: "#2AD1B4", Interest: "#6EE7B7", "Balance adjustment": "#B8B2A7" };
  const tint = (c) => TINT[c] || "#B8B2A7";
  const mono = (c) => { const w = String(c || "?").trim().split(/\s+/); return (w.length > 1 ? w[0][0] + w[1][0] : String(c || "?").slice(0, 2)).toUpperCase(); };
  const M = { month: thisMonth(), tab: "home", sel: null, sheet: "", q: "", filter: "All", classic: false, toast: "", add: null };
  const short = (n) => { const a = Math.abs(n), s = n < 0 ? "−" : ""; if (a >= 1e5) return s + "₹" + (a / 1e5).toFixed(a >= 1e6 ? 0 : 1) + "L"; if (a >= 1e3) return s + "₹" + (a / 1e3).toFixed(a >= 1e4 ? 0 : 1) + "k"; return s + "₹" + Math.round(a); };
  const money = (n) => (n < 0 ? "−" : "") + fmt(Math.abs(n));
  const addMonths = (m, d) => { const [y, mo] = m.split("-").map(Number), dt = new Date(y, mo - 1 + d, 1); return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}`; };
  const shortMonth = (m) => { const [y, mo] = m.split("-"); return new Date(y, mo - 1, 1).toLocaleString("en-IN", { month: "long", year: "numeric" }); };
  const dayLabel = (d) => { const t = todayStr(), y = isoDate(new Date(Date.now() - 864e5)); if (d === t) return "Today"; if (d === y) return "Yesterday"; return new Date(d + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }); };
  const bankNames = () => data.accounts.filter((a) => a.kind === "bank account").map((a) => a.name);

  function calc(m) {
    const st = m + "-01", tx = data.transactions, inM = tx.filter((t) => String(t.date).slice(0, 7) === m);
    const inc = sum(inM.filter((t) => t.type === "income"), (t) => t.amount), exp = sum(inM.filter((t) => t.type === "expense"), (t) => t.amount);
    const adj = sum(inM.filter((t) => t.type === "adjust"), adjAmt);
    const carry = sum(tx.filter((t) => String(t.date) < st && (t.type === "income" || t.type === "expense" || t.type === "adjust")), flowAmt);
    return { inM, inc, exp, adj, carry, avail: carry + inc - exp + adj };
  }
  function spark(m, c) {
    const [y, mo] = m.split("-").map(Number), dim = new Date(y, mo, 0).getDate(), now = new Date(), cur = m === thisMonth();
    const last = cur ? now.getDate() : dim, vals = [];
    let run = c.carry;
    for (let d = 1; d <= last; d++) {
      const ds = `${m}-${pad2(d)}`;
      run += sum(data.transactions.filter((t) => t.date === ds && (t.type === "income" || t.type === "expense" || t.type === "adjust")), flowAmt);
      vals.push(run);
    }
    if (vals.length < 2) vals.unshift(c.carry);
    const mn = Math.min(...vals), mx = Math.max(...vals), span = mx - mn || 1;
    const pts = vals.map((v, i) => [i * (300 / (vals.length - 1)), 50 - ((v - mn) / span) * 42]);
    const line = "M" + pts.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" L");
    return { line, fill: line + " L300 56 L0 56 Z" };
  }
  const rowHtml = (t) => {
    const isOut = t.type === "expense", isIn = t.type === "income";
    const title = t.note || t.category || "Entry", meta = [t.category, t.account].filter(Boolean).join(" · ");
    const col = isIn ? "var(--teal)" : isOut ? "var(--ink)" : "var(--ink3)";
    return `<button class="m2row m2tap" data-act="open" data-id="${esc(t.id)}"><span class="m2ic" style="background:${tint(t.category)}">${esc(mono(t.type === "transfer" ? "TR" : t.category))}</span><span class="m2rt"><b>${esc(title)}</b><i>${esc(meta)}</i></span><span class="m2ra" style="color:${col}">${esc(txAmt(t))}</span></button>`;
  };

  // ---------- screens ----------
  function home() {
    const c = calc(M.month), cur = M.month === thisMonth(), now = new Date(), [y, mo] = M.month.split("-").map(Number), dim = new Date(y, mo, 0).getDate();
    const daysLeft = cur ? dim - now.getDate() + 1 : 0, perDay = cur && daysLeft > 0 ? c.avail / daysLeft : null, sp = spark(M.month, c);
    const t0 = Date.now(), wk = (a, b) => sum(data.transactions.filter((t) => t.type === "expense" && Date.parse(t.date) > t0 - b * 864e5 && Date.parse(t.date) <= t0 - a * 864e5), (t) => t.amount);
    const w1 = wk(0, 7), w0 = wk(7, 14), wd = w0 > 0 ? Math.round(((w1 - w0) / w0) * 100) : null;
    const banks = data.accounts.filter((a) => a.kind === "bank account");
    const buds = data.budgets.map((b) => { const s = budgetSpent(b.category, M.month); return { b, s, p: b.limit ? s / b.limit : 0 }; }).sort((a, b) => b.p - a.p).slice(0, 4);
    const C = 2 * Math.PI * 33, ring = (p) => (Math.min(p, 1) * C).toFixed(1) + " " + C.toFixed(1);
    const pend = typeof smsPending === "function" ? smsPending().parsed.filter((r) => !r.dup && !r.dup2 && !r.auto).length : 0;
    const nm = (user && (user.displayName || user.email)) || "Demo", ini = nm.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase() || "ME";
    const hr = now.getHours(), greet = hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening";
    const recent = data.transactions.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.ts || "").localeCompare(String(a.ts || ""))).slice(0, 5);
    return `<div class="m2pad m2fade">
      <div class="m2head"><span class="m2av">${esc(ini)}</span><div class="m2hi"><i>${greet} · ${now.toLocaleDateString("en-IN", { day: "numeric", month: "long" })}</i><b>${esc(nm)}</b></div><button class="m2sq m2tap" data-act="classic" data-v="budgets" aria-label="Budget alerts">${overBudget().length}${overBudget().length ? '<u class="m2dot"></u>' : ""}</button></div>
      <div class="m2nav"><button class="m2tap" data-act="mprev" aria-label="Previous month">‹</button><span>${esc(shortMonth(M.month))}</span><button class="m2tap" data-act="mnext" aria-label="Next month"${M.month >= thisMonth() ? " disabled" : ""}>›</button></div>
      <div class="m2hero m2pop"><div class="m2heroc"></div>
        <div class="m2eye"><i></i>Balance available${cur ? " · " + daysLeft + " days left" : ""}</div>
        <div class="m2big"><b>${money(c.avail)}</b>${perDay != null ? `<span>/ ${money(perDay)} a day</span>` : ""}</div>
        <svg viewBox="0 0 300 56" preserveAspectRatio="none" class="m2spark"><path d="${sp.fill}" fill="rgba(255,255,255,.13)"/><path d="${sp.line}" fill="none" stroke="#C9F24D" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <div class="m2io"><div><i>In</i><b>${short(c.inc)}</b></div><div><i>Out</i><b>${short(c.exp)}</b></div><div><i>B/F</i><b>${short(c.carry)}</b></div></div></div>
      ${pend ? `<button class="m2card m2tap m2pend" data-act="sms"><b>${pend} SMS waiting</b><span>Tap to review and add</span></button>` : ""}
      <div class="m2card"><div class="m2ct">Last 7 days</div><div class="m2wk"><b>${fmt(w1)}</b>${wd == null ? "" : `<span style="color:${wd <= 0 ? "var(--teal)" : "var(--coral)"}">${wd <= 0 ? "↓" : "↑"} ${Math.abs(wd)}% vs previous week</span>`}</div></div>
      ${banks.length ? `<div class="m2sec">Bank balances</div><div class="m2banks">${banks.map((a) => `<div class="m2bank"><i>${esc(a.name)}</i><b>${money(acctBal(a).cur)}</b></div>`).join("")}</div>` : ""}
      ${buds.length ? `<div class="m2sec">Budgets <button class="m2lnk" data-act="classic" data-v="budgets">All</button></div><div class="m2rings">${buds.map(({ b, s, p }) => `<div class="m2ringc"><svg viewBox="0 0 80 80" width="64" height="64"><circle cx="40" cy="40" r="33" fill="none" stroke="var(--chip)" stroke-width="8"/><circle cx="40" cy="40" r="33" fill="none" stroke="${p > 1 ? "var(--coral)" : p > 0.85 ? "var(--amber)" : tint(b.category)}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${ring(p)}" transform="rotate(-90 40 40)"/></svg><b>${Math.round(p * 100)}%</b><i>${esc(b.category)}</i><em>${p > 1 ? short(s - b.limit) + " over" : short(b.limit - s) + " left"}</em></div>`).join("")}</div>` : ""}
      <div class="m2sec">Recent <button class="m2lnk" data-act="tab" data-v="spend">See all</button></div>
      <div class="m2list">${recent.map(rowHtml).join("") || '<p class="m2empty">No transactions yet.</p>'}</div></div>`;
  }
  function spendList() {
    const q = M.q.trim().toLowerCase();
    const inM = data.transactions.filter((t) => String(t.date).slice(0, 7) === M.month);
    const vis = inM.filter((t) => (M.filter === "All" || t.category === M.filter) && (!q || (String(t.note || "") + " " + String(t.category || "") + " " + String(t.account || "")).toLowerCase().includes(q)));
    const by = {}; vis.forEach((t) => (by[t.date] = by[t.date] || []).push(t));
    const days = Object.keys(by).sort().reverse();
    return days.map((d) => `<div class="m2day"><span>${esc(dayLabel(d))}</span><i>${fmt(sum(by[d].filter((t) => t.type === "expense"), (t) => t.amount))}</i></div><div class="m2list">${by[d].sort((a, b) => String(b.ts || "").localeCompare(String(a.ts || ""))).map(rowHtml).join("")}</div>`).join("") || '<p class="m2empty">Nothing here.</p>';
  }
  function spend() {
    const cats = ["All", ...[...new Set(data.transactions.filter((t) => String(t.date).slice(0, 7) === M.month).map((t) => t.category).filter(Boolean))].sort()];
    return `<div class="m2pad m2fade"><h1 class="m2h1">Spend</h1>
      <div class="m2nav"><button class="m2tap" data-act="mprev" aria-label="Previous month">‹</button><span>${esc(shortMonth(M.month))}</span><button class="m2tap" data-act="mnext" aria-label="Next month"${M.month >= thisMonth() ? " disabled" : ""}>›</button></div>
      <label class="m2search"><input id="m2q" type="search" placeholder="Search notes, categories" value="${esc(M.q)}" autocomplete="off"></label>
      <div class="m2chips">${cats.map((c) => `<button class="m2chip m2tap${M.filter === c ? " on" : ""}" data-act="filter" data-v="${esc(c)}">${esc(c)}</button>`).join("")}</div>
      <div id="m2list">${spendList()}</div></div>`;
  }
  function more() {
    const items = [["budgets", "Budgets"], ["investments", "Investments"], ["networth", "Net worth"], ["goals", "Goals"], ["subs", "Subscriptions"], ["transactions", "Classic ledger (import, transfers, keywords)"], ["overview", "Classic dashboard"]];
    return `<div class="m2sheetbox"><div class="m2grab"></div><h2>More</h2>
      ${items.map(([v, l]) => `<button class="m2mrow m2tap" data-act="classic" data-v="${v}"><span>${esc(l)}</span><i>›</i></button>`).join("")}
      <button class="m2mrow m2tap" data-act="theme"><span>Light / dark</span><i>◐</i></button>
      <button class="m2mrow m2tap" data-act="auth"><span>${mode === "demo" ? "Reset demo data" : "Sign out"}</span><i>›</i></button>
      <p class="m2ver">SmartFinTrack v${APP_BUILD} · new look (preview)</p></div>`;
  }
  function detail() {
    const t = data.transactions.find((x) => x.id === M.sel); if (!t) return "";
    const row = (k, v) => v ? `<div class="m2kv"><i>${k}</i><b>${esc(v)}</b></div>` : "";
    return `<div class="m2sheetbox"><div class="m2grab"></div>
      <div class="m2dh"><span class="m2ic big" style="background:${tint(t.category)}">${esc(mono(t.category))}</span><div><b>${esc(t.note || t.category)}</b><i>${esc(t.date)}</i></div></div>
      <div class="m2amt" style="color:${t.type === "income" ? "var(--teal)" : "var(--ink)"}">${esc(txAmt(t))}</div>
      ${row("Type", t.type)}${row("Category", t.category)}${row("Account", t.account)}${t.raw ? `<div class="m2raw"><i>Original SMS</i>${esc(t.raw)}</div>` : ""}
      <div class="m2acts"><button class="m2btn ghost m2tap" data-act="del">Delete</button><button class="m2btn m2tap" data-act="edit">Edit</button></div></div>`;
  }
  const catsFor = (k) => (k === "in" ? INCOME_CATS : k === "xfer" ? XFER_CATS : EXPENSE_CATS);
  function addSheet() {
    const a = M.add, cats = catsFor(a.kind), keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "⌫"];
    return `<div class="m2sheetbox"><div class="m2grab"></div>
      <div class="m2seg">${[["out", "Expense"], ["in", "Income"], ["xfer", "Transfer"]].map(([k, l]) => `<button class="m2tap${a.kind === k ? " on" : ""}" data-act="kind" data-v="${k}">${l}</button>`).join("")}</div>
      ${a.kind === "xfer" ? `<div class="m2seg small">${[["out", "Money out"], ["in", "Money in"]].map(([k, l]) => `<button class="m2tap${a.dir === k ? " on" : ""}" data-act="dir" data-v="${k}">${l}</button>`).join("")}</div>` : ""}
      <div class="m2amtin">${a.amount ? "₹" + esc(a.amount) : '<span>₹0</span>'}</div>
      <div class="m2chips wrap">${cats.map((c) => `<button class="m2chip m2tap${a.cat === c ? " on" : ""}" data-act="cat" data-v="${esc(c)}">${esc(c)}</button>`).join("")}</div>
      <div class="m2fields"><input id="m2note" placeholder="Note" maxlength="120" value="${esc(a.note)}"><input id="m2date" type="date" value="${esc(a.date)}"></div>
      ${bankNames().length ? `<div class="m2chips wrap"><button class="m2chip m2tap${!a.account ? " on" : ""}" data-act="acct" data-v="">No account</button>${bankNames().map((n) => `<button class="m2chip m2tap${a.account === n ? " on" : ""}" data-act="acct" data-v="${esc(n)}">${esc(n)}</button>`).join("")}</div>` : ""}
      <div class="m2keys">${keys.map((k) => `<button class="m2key m2tap" data-act="key" data-v="${k}">${k}</button>`).join("")}</div>
      <button class="m2btn full m2tap" data-act="save">Save ${a.kind === "in" ? "income" : a.kind === "xfer" ? "transfer" : "expense"}</button></div>`;
  }

  // ---------- shell ----------
  let root = null;
  const active = () => { const p = pref(); if (M.classic) return false; if (mode === "firebase" && !user) return false; return p === "force" || matchMedia("(max-width: 700px)").matches; };
  function ensureFonts() { if (document.getElementById("m2fonts")) return; const l = document.createElement("link"); l.id = "m2fonts"; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700;800&family=DM+Sans:wght@400;500;600;700&display=swap"; document.head.appendChild(l); }
  function say(msg) { M.toast = msg; const t = document.getElementById("m2toast"); if (t) { t.textContent = msg; t.classList.add("on"); clearTimeout(say.t); say.t = setTimeout(() => t.classList.remove("on"), 2200); } }
  function sheetHtml() { return M.sheet === "add" ? addSheet() : M.sheet === "more" ? more() : M.sheet === "detail" ? detail() : ""; }
  function paintSheet() {
    const sh = root && root.querySelector("#m2sheet"); if (!sh) return;
    const h = sheetHtml(); sh.innerHTML = h ? `<div class="m2back" data-act="close"></div>${h}` : ""; sh.classList.toggle("open", !!h);
  }
  function paint() {
    const on = active();
    document.body.classList.toggle("m2on", on);
    const pill = document.getElementById("m2pill"); if (pill) pill.hidden = on || !M.classic || !(mode === "demo" || user);
    if (!on) { if (root) root.hidden = true; return; }
    ensureFonts();
    if (!root) { root = document.createElement("div"); root.id = "m2"; document.body.appendChild(root); }
    root.hidden = false; root.dataset.theme = document.documentElement.dataset.theme === "light" ? "light" : "dark"; root.classList.toggle("phone", pref() === "force");
    const sc = root.querySelector(".m2scroll"), top = sc ? sc.scrollTop : 0, qf = document.activeElement && document.activeElement.id === "m2q";
    root.innerHTML = `<div class="m2scroll">${M.tab === "spend" ? spend() : home()}</div>
      <nav class="m2tabs"><button class="m2tap${M.tab === "home" ? " on" : ""}" data-act="tab" data-v="home"><b>⌂</b>Home</button><button class="m2tap${M.tab === "spend" ? " on" : ""}" data-act="tab" data-v="spend"><b>☰</b>Spend</button><button class="m2fab m2tap" data-act="add" aria-label="Add transaction">+</button><button class="m2tap" data-act="classic" data-v="budgets"><b>◔</b>Budgets</button><button class="m2tap${M.sheet === "more" ? " on" : ""}" data-act="more"><b>⋯</b>More</button></nav>
      <div id="m2sheet" class="m2sheet"></div><div id="m2toast" class="m2toast">${esc(M.toast)}</div>`;
    root.querySelector(".m2scroll").scrollTop = top; paintSheet();
    if (qf) { const q = root.querySelector("#m2q"); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
  }
  function openClassic(v) { M.classic = true; M.sheet = ""; paint(); goTo(v); }
  function openAdd() { M.add = { kind: "out", dir: "out", amount: "", cat: EXPENSE_CATS[0], note: "", account: "", date: todayStr() }; M.sheet = "add"; paintSheet(); }
  async function save() {
    const a = M.add, amt = Number(a.amount);
    if (!(amt > 0)) { say("Enter an amount"); return; }
    a.note = (document.getElementById("m2note") || { value: a.note }).value; a.date = (document.getElementById("m2date") || { value: a.date }).value || todayStr();
    const type = a.kind === "in" ? "income" : a.kind === "xfer" ? "transfer" : "expense", dir = a.kind === "in" ? "in" : a.kind === "xfer" ? a.dir : "out";
    await add("transactions", { date: a.date, type, dir, amount: amt, note: a.note.trim().slice(0, 120), category: a.cat, account: a.account });
    M.sheet = ""; M.month = a.date.slice(0, 7) <= thisMonth() ? a.date.slice(0, 7) : M.month; paint(); say("Added " + fmt(amt));
  }
  function onClick(e) {
    const b = e.target.closest("[data-act]"); if (!b || !root || !root.contains(b)) return;
    const act = b.dataset.act, v = b.dataset.v, a = M.add;
    if (act === "tab") { M.tab = v; M.sheet = ""; paint(); }
    else if (act === "mprev") { M.month = addMonths(M.month, -1); paint(); }
    else if (act === "mnext") { if (M.month < thisMonth()) { M.month = addMonths(M.month, 1); paint(); } }
    else if (act === "filter") { M.filter = v; paint(); }
    else if (act === "open") { M.sel = b.dataset.id; M.sheet = "detail"; paintSheet(); }
    else if (act === "close") { M.sheet = ""; paint(); }
    else if (act === "more") { M.sheet = M.sheet === "more" ? "" : "more"; paint(); }
    else if (act === "add") openAdd();
    else if (act === "classic") openClassic(v);
    else if (act === "theme") { const t = document.getElementById("themeBtn"); if (t) t.click(); setTimeout(paint, 60); }
    else if (act === "auth") { const x = document.getElementById("authBtn"); if (x) x.click(); }
    else if (act === "sms") { if (typeof smsSeen !== "undefined") smsSeen.clear(); if (window.smsPopupCheck) window.smsPopupCheck(); }
    else if (act === "edit") { const id = M.sel; M.sheet = ""; paint(); if (typeof openEdit === "function") openEdit("transactions", id); }
    else if (act === "del") { const t = data.transactions.find((x) => x.id === M.sel); if (t && confirm("Delete this entry?")) { M.sheet = ""; remove("transactions", t.id); paint(); say("Deleted"); } }
    else if (a && act === "kind") { a.kind = v; a.cat = catsFor(v)[0]; a.dir = v === "in" ? "in" : "out"; keepText(); paintSheet(); }
    else if (a && act === "dir") { a.dir = v; keepText(); paintSheet(); }
    else if (a && act === "cat") { a.cat = v; keepText(); paintSheet(); }
    else if (a && act === "acct") { a.account = v; keepText(); paintSheet(); }
    else if (a && act === "key") { a.amount = v === "⌫" ? a.amount.slice(0, -1) : v === "." ? (a.amount.includes(".") ? a.amount : (a.amount || "0") + ".") : (a.amount === "0" ? "" : a.amount) + v; if (a.amount.length > 9) a.amount = a.amount.slice(0, 9); keepText(); paintSheet(); }
    else if (a && act === "save") save();
  }
  function keepText() { const n = document.getElementById("m2note"), d = document.getElementById("m2date"); if (M.add && n) { M.add.note = n.value; if (d && d.value) M.add.date = d.value; } }
  function onInput(e) { if (e.target.id === "m2q") { M.q = e.target.value; const l = document.getElementById("m2list"); if (l) l.innerHTML = spendList(); } }

  document.addEventListener("click", onClick);
  document.addEventListener("input", onInput);
  // floating link back to the new look while a classic page is open
  const pill = document.createElement("button"); pill.id = "m2pill"; pill.hidden = true; pill.textContent = "✨ New look"; pill.onclick = () => { M.classic = false; paint(); };
  document.body.appendChild(pill);
  const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "css/mobile.css?v=" + APP_BUILD; document.head.appendChild(css);
  listeners.add(() => { try { if (M.sheet === "detail" && !data.transactions.some((t) => t.id === M.sel)) M.sheet = ""; if (M.sheet === "add") return; paint(); } catch (e) { console.error("new look failed", e); } });
  addEventListener("resize", paint);
  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  setTimeout(paint, 0);
})();
