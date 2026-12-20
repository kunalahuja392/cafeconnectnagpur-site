(function () {
  const cfg = window.CC_CONFIG || {};
  const API = cfg.supabaseUrl + "/rest/v1/";
  const H = { apikey: cfg.supabaseAnonKey, Authorization: "Bearer " + cfg.supabaseAnonKey };
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  const SEG = {
    Morning: { emoji: "🌅", note: "Coffee Run & Rave · 6:30 AM – 12:00 PM · Free entry" },
    Afternoon: { emoji: "🏆", note: "Competitions · 3:00 – 6:00 PM" },
    Evening: { emoji: "✨", note: "Experiences · 6:00 PM onwards" },
    Night: { emoji: "🪩", note: "Night Rave · 8:00 PM onwards" }
  };
  const ICON = { "coffee-run": "🏃", "coffee-rave": "🎧", "party-games": "🎲", chess: "♟️", jenga: "🧱", uno: "🃏", "pet-show": "🐾", "evening-challenges": "🎮", "flea-market": "🛍️", "festival-pass": "🎟️", "neon-dj-night": "🪩" };
  const COLORS = ["#ff2e93", "#d7ff1f", "#22d3ee", "#a78bfa", "#ffcf3f", "#fb923c"];

  let events = [], regs = [], board = [], lbEvent = null, filter = "all";

  // countdown to 27 Dec 2026, 6:30 AM IST
  const target = new Date("2026-12-27T06:30:00+05:30").getTime();
  function tick() {
    let d = Math.max(0, target - Date.now());
    const pad = n => String(n).padStart(2, "0");
    $("cd-d").textContent = pad(Math.floor(d / 864e5)); d %= 864e5;
    $("cd-h").textContent = pad(Math.floor(d / 36e5)); d %= 36e5;
    $("cd-m").textContent = pad(Math.floor(d / 6e4)); d %= 6e4;
    $("cd-s").textContent = pad(Math.floor(d / 1e3));
  }
  tick(); setInterval(tick, 1000);

  async function get(path) {
    const r = await fetch(API + path, { headers: H });
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }

  function countFor(slug) { return regs.filter(r => r.event_slug === slug).length; }

  function renderLineup() {
    const wrap = $("segments"); wrap.replaceChildren();
    Object.keys(SEG).forEach(seg => {
      const list = events.filter(e => e.segment === seg);
      if (!list.length) return;
      const s = el("div", "segment seg-" + seg);
      const head = el("div", "seg-head");
      head.append(el("span", "emoji", SEG[seg].emoji), el("h3", null, seg), el("p", null, SEG[seg].note));
      const grid = el("div", "ev-grid");
      list.forEach(e => {
        const c = el("article", "ev");
        const top = el("div", "top");
        top.append(el("span", "ic", ICON[e.slug] || "⭐"), el("span", "price" + (/free/i.test(e.price_label) ? " free" : ""), e.price_label));
        c.append(top, el("h4", null, e.name), el("p", "time", "🕒 " + e.time_label), el("p", "blurb", e.blurb || ""));
        if (e.prize) c.append(el("p", "prize", "🎁 " + e.prize));
        const f = el("div", "foot");
        const cnt = el("span", "count"); const b = el("b", null, String(countFor(e.slug))); cnt.append(b, document.createTextNode(" enrolled"));
        const btn = el("button", "reg-btn", e.open ? "Register" : "Closed");
        btn.disabled = !e.open;
        btn.addEventListener("click", () => openReg(e));
        f.append(cnt, btn); c.append(f); grid.append(c);
      });
      s.append(head, grid); wrap.append(s);
    });
  }

  function renderBoard() {
    const tabs = $("lbTabs"); tabs.replaceChildren();
    const comp = events.filter(e => ["chess", "jenga", "uno", "evening-challenges", "pet-show"].includes(e.slug));
    if (!lbEvent && comp.length) lbEvent = comp[0].slug;
    comp.forEach(e => {
      const t = el("button", "tab" + (e.slug === lbEvent ? " on" : ""), (ICON[e.slug] || "") + " " + e.name.replace(" Tournament", ""));
      t.addEventListener("click", () => { lbEvent = e.slug; renderBoard(); });
      tabs.append(t);
    });
    const rows = board.filter(r => r.event_slug === lbEvent).sort((a, b) => b.points - a.points);
    const ol = $("board"); ol.replaceChildren();
    rows.forEach((r, i) => {
      const li = el("li");
      const who = el("div", "who", r.player); if (r.note) who.append(el("small", null, r.note));
      li.append(el("span", "rank", i < 3 ? ["🥇", "🥈", "🥉"][i] : "#" + (i + 1)), who, el("span", "pts", r.points + " pts"));
      ol.append(li);
    });
    $("boardEmpty").classList.toggle("show", rows.length === 0);
  }

  function renderEnroll() {
    $("totalCount").textContent = regs.length;
    const stats = $("enrollStats"); stats.replaceChildren();
    const sel = $("enrollFilter");
    if (sel.options.length === 1) events.forEach(e => sel.append(new Option(e.name, e.slug)));
    events.forEach(e => {
      const b = el("button", "stat" + (filter === e.slug ? " on" : ""));
      b.append(el("b", null, String(countFor(e.slug))), el("small", null, (ICON[e.slug] || "") + " " + e.name));
      b.addEventListener("click", () => { filter = filter === e.slug ? "all" : e.slug; sel.value = filter; renderEnroll(); });
      stats.append(b);
    });
    const name = Object.fromEntries(events.map(e => [e.slug, e.name]));
    const list = regs.filter(r => filter === "all" || r.event_slug === filter);
    const ul = $("enrollList"); ul.replaceChildren();
    list.slice(0, 300).forEach((r, i) => {
      const li = el("li");
      const av = el("span", "av", (r.display_name || "?").charAt(0).toUpperCase());
      av.style.background = COLORS[(r.id || i) % COLORS.length];
      const t = el("span", null, r.display_name);
      const extra = [name[r.event_slug], r.pass_type, r.team_name, r.pet_name ? "🐾 " + r.pet_name : null].filter(Boolean).join(" · ");
      li.append(av, t, el("small", null, extra));
      ul.append(li);
    });
    $("enrollEmpty").classList.toggle("show", list.length === 0);
  }
  $("enrollFilter").addEventListener("change", e => { filter = e.target.value; renderEnroll(); });

  async function load() {
    try {
      [events, regs, board] = await Promise.all([
        get("events?select=*&order=sort"),
        get("registrations?select=id,event_slug,display_name,team_name,pass_type,pet_name,created_at&status=eq.approved&order=created_at.desc&limit=2000"),
        get("leaderboard?select=*")
      ]);
    } catch (e) { console.warn("load failed", e); }
    renderLineup(); renderBoard(); renderEnroll();
  }
  load(); setInterval(load, 30000);

  // registration modal
  const dlg = $("reg"), form = $("regForm"), msg = $("regMsg");
  function openReg(e, pass) {
    form.reset(); msg.textContent = ""; msg.className = "msg";
    form.event_slug.value = e.slug;
    $("regTitle").textContent = e.name;
    $("regSegment").textContent = e.segment;
    $("regMeta").textContent = e.time_label + " · " + e.price_label;
    form.className = e.kind === "pass" ? "show-pass" : e.kind === "pet" ? "show-pet" : e.kind === "team" ? "show-team" : "";
    if (pass) form.pass_type.value = pass;
    current = e;
    updatePay();
    dlg.showModal();
  }
  let current = null;
  const PASS = { Solo: 79, Duo: 149, "5-Stack": 299 };
  function amountFor(e) { return e.slug === "festival-pass" ? (PASS[form.pass_type.value] || 79) : (e.amount || 0); }
  function updatePay() {
    if (!current) return;
    const amt = amountFor(current);
    const box = $("payBox");
    box.classList.toggle("show", amt > 0);
    form.screenshot.required = amt > 0;
    if (amt <= 0) return;
    $("payAmount").textContent = "₹" + amt;
    const note = "SUNDAZE " + current.name;
    const qr = $("payQr"); qr.replaceChildren();
    const link = $("payLink");
    if (cfg.upiId) {
      const uri = "upi://pay?pa=" + encodeURIComponent(cfg.upiId) + "&pn=" + encodeURIComponent(cfg.payeeName || "SUNDAZE") + "&am=" + amt + "&cu=INR&tn=" + encodeURIComponent(note);
      if (window.qrcode) { const q = qrcode(0, "M"); q.addData(uri); q.make(); qr.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
      $("payUpi").textContent = "UPI: " + cfg.upiId;
      link.href = uri; link.style.display = "";
    } else if (cfg.paymentQrImage) {
      const img = new Image(); img.src = cfg.paymentQrImage; img.alt = "Payment QR"; qr.append(img);
      $("payUpi").textContent = "Pay ₹" + amt + " and keep the screenshot.";
      link.style.display = "none";
    } else {
      qr.textContent = "Payment QR coming soon. WhatsApp 70302 55335 to pay.";
      $("payUpi").textContent = "";
      link.style.display = "none";
    }
  }
  form.pass_type.addEventListener("change", updatePay);
  $("closeReg").addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  document.querySelectorAll(".pass").forEach(p => p.addEventListener("click", () => {
    const e = events.find(x => x.slug === "festival-pass");
    if (e) openReg(e, p.dataset.pass);
  }));

  form.addEventListener("submit", async ev => {
    ev.preventDefault();
    msg.className = "msg";
    if (!form.checkValidity()) { msg.textContent = "Please add your name and a valid phone number."; msg.classList.add("err"); return; }
    const fd = new FormData(form);
    const file = fd.get("screenshot"); fd.delete("screenshot");
    const d = Object.fromEntries(fd);
    const amt = current ? amountFor(current) : 0;
    if (amt > 0 && (!file || !file.size)) { msg.textContent = "Please upload your payment screenshot."; msg.classList.add("err"); return; }
    if (file && file.size > 5 * 1024 * 1024) { msg.textContent = "Screenshot is too large (max 5 MB)."; msg.classList.add("err"); return; }
    if (!form.classList.contains("show-pass")) delete d.pass_type;
    if (!form.classList.contains("show-team")) delete d.team_name;
    if (!form.classList.contains("show-pet")) delete d.pet_name;
    Object.keys(d).forEach(k => { if (d[k] === "") delete d[k]; });
    const btn = $("regSubmit"); btn.disabled = true; btn.textContent = "Registering…";
    try {
      if (amt > 0) {
        const ext = ({ "image/png": "png", "image/webp": "webp" })[file.type] || "jpg";
        const path = d.event_slug + "/" + crypto.randomUUID() + "." + ext;
        const up = await fetch(cfg.supabaseUrl + "/storage/v1/object/payment-proofs/" + path, { method: "POST", headers: { ...H, "Content-Type": file.type || "image/jpeg" }, body: file });
        if (!up.ok) throw new Error("upload failed");
        d.screenshot_path = path;
      } else { delete d.upi_ref; }
      const r = await fetch(API + "registrations", { method: "POST", headers: { ...H, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(d) });
      if (r.status === 409) { msg.textContent = "This phone number is already registered for this event. See you there!"; msg.classList.add("ok"); return; }
      if (!r.ok) throw new Error(await r.text());
      msg.textContent = amt > 0 ? "Submitted! 🎉 Your spot is confirmed once the team verifies your payment." : "You're in! 🎉 See you on 27 December.";
      msg.classList.add("ok");
      confetti();
      load();
      setTimeout(() => dlg.close(), amt > 0 ? 4000 : 2200);
    } catch (e) {
      msg.textContent = "Something went wrong. Please try again, or WhatsApp us.";
      msg.classList.add("err");
    } finally { btn.disabled = false; btn.textContent = "Confirm registration"; }
  });

  function confetti() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (let i = 0; i < 80; i++) {
      const c = el("i", "confetti");
      c.style.left = Math.random() * 100 + "vw";
      c.style.background = COLORS[i % COLORS.length];
      c.style.animationDuration = 1.8 + Math.random() * 1.8 + "s";
      c.style.animationDelay = Math.random() * .4 + "s";
      document.body.append(c);
      setTimeout(() => c.remove(), 4000);
    }
  }
})();
