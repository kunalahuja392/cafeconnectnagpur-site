(function () {
  const cfg = window.CC_CONFIG;
  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const views = ["loginView", "denyView", "appView"];
  const show = v => views.forEach(x => $(x).hidden = x !== v);

  let events = [], regs = [], board = [], fStatus = "pending";
  const shotUrls = {};

  // ---------- auth ----------
  async function boot() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { $("logout").hidden = true; $("who").textContent = ""; return show("loginView"); }
    $("who").textContent = session.user.email; $("logout").hidden = false;
    const { data: isAdmin } = await sb.rpc("is_admin");
    if (!isAdmin) return show("denyView");
    show("appView");
    await loadAll();
  }
  $("loginForm").addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.target, m = $("loginMsg"); m.className = "msg"; m.textContent = "Signing in…";
    const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
    if (error) { m.textContent = error.message; m.classList.add("err"); return; }
    m.textContent = ""; boot();
  });
  $("signupBtn").addEventListener("click", async () => {
    const f = $("loginForm"), m = $("loginMsg"); m.className = "msg";
    if (!f.email.value || f.password.value.length < 8) { m.textContent = "Enter your email and a password of at least 8 characters, then tap this again."; m.classList.add("err"); return; }
    const { data, error } = await sb.auth.signUp({ email: f.email.value.trim(), password: f.password.value, options: { emailRedirectTo: location.href } });
    if (error) { m.textContent = error.message; m.classList.add("err"); return; }
    if (data.session) { boot(); return; }
    m.textContent = "Check your inbox and confirm your email, then sign in here."; m.classList.add("ok");
  });
  $("logout").addEventListener("click", async () => { await sb.auth.signOut(); boot(); });

  // ---------- data ----------
  async function loadAll() {
    const [e, r, b] = await Promise.all([
      sb.from("events").select("*").order("sort"),
      sb.from("registrations").select("*").order("created_at", { ascending: false }).limit(5000),
      sb.from("leaderboard").select("*").order("points", { ascending: false })
    ]);
    events = e.data || []; regs = r.data || []; board = b.data || [];
    if (r.error) alert("Could not load registrations: " + r.error.message);
    fillSelects(); renderKpis(); renderRows(); renderBoard(); renderToggles();
  }
  const evName = slug => (events.find(e => e.slug === slug) || {}).name || slug;

  function fillSelects() {
    const s = $("fEvent"), keep = s.value;
    s.replaceChildren(new Option("All events", "all"), ...events.map(e => new Option(e.name, e.slug)));
    s.value = keep || "all";
    const l = $("lbEvent"), keepL = l.value;
    l.replaceChildren(...events.filter(e => ["chess", "jenga", "uno", "evening-challenges", "pet-show"].includes(e.slug)).map(e => new Option(e.name, e.slug)));
    if (keepL) l.value = keepL;
  }

  function renderKpis() {
    const c = s => regs.filter(r => r.status === s).length;
    const money = regs.filter(r => r.status === "approved").reduce((a, r) => a + (r.amount || 0), 0);
    const pendingMoney = regs.filter(r => r.status === "pending").reduce((a, r) => a + (r.amount || 0), 0);
    const k = $("kpis"); k.replaceChildren();
    [["", regs.length, "total registrations"], ["p", c("pending"), "pending review (₹" + pendingMoney + ")"], ["a", c("approved"), "approved"], ["r", c("rejected"), "rejected"], ["m", "₹" + money, "verified collections"]]
      .forEach(([cls, n, label]) => { const d = el("div", "kpi " + cls); d.append(el("b", null, String(n)), el("small", null, label)); k.append(d); });
  }

  function filtered() {
    const ev = $("fEvent").value, q = $("fSearch").value.trim().toLowerCase();
    return regs.filter(r => (fStatus === "all" || r.status === fStatus) && (ev === "all" || r.event_slug === ev) &&
      (!q || [r.full_name, r.phone, r.email, r.upi_ref, r.team_name, r.pet_name].join(" ").toLowerCase().includes(q)));
  }

  async function signedUrl(path) {
    if (shotUrls[path]) return shotUrls[path];
    const { data } = await sb.storage.from("payment-proofs").createSignedUrl(path, 3600);
    return (shotUrls[path] = data && data.signedUrl);
  }

  function renderRows() {
    const tb = $("rows"); tb.replaceChildren();
    const list = filtered();
    $("noRows").hidden = list.length > 0;
    list.forEach(r => {
      const tr = el("tr");
      const when = new Date(r.created_at);
      const td1 = el("td"); td1.append(el("span", null, when.toLocaleDateString("en-IN", { day: "numeric", month: "short" })), el("small", null, when.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })));
      const td2 = el("td"); td2.append(el("b", null, r.full_name));
      const td3 = el("td");
      const digits = (r.phone || "").replace(/\D/g, "");
      const tel = el("a", null, r.phone); tel.href = "tel:" + digits;
      const wa = el("a", null, "WhatsApp"); wa.href = "https://wa.me/" + (digits.length === 10 ? "91" + digits : digits); wa.target = "_blank"; wa.rel = "noopener";
      td3.append(tel, el("br"), wa); if (r.email) td3.append(el("small", null, r.email));
      const td4 = el("td", null, evName(r.event_slug));
      const td5 = el("td"); [r.pass_type && "Pass: " + r.pass_type, r.team_name && "Team: " + r.team_name, r.pet_name && "Pet: " + r.pet_name].filter(Boolean).forEach(t => td5.append(el("small", null, t)));
      const td6 = el("td", null, r.amount ? "₹" + r.amount : "Free");
      const td7 = el("td");
      if (r.screenshot_path) {
        const img = el("img", "thumb"); img.alt = "Payment screenshot"; img.loading = "lazy";
        signedUrl(r.screenshot_path).then(u => { if (u) img.src = u; });
        img.addEventListener("click", async () => { $("shotImg").src = await signedUrl(r.screenshot_path); $("shot").showModal(); });
        td7.append(img);
      }
      if (r.upi_ref) td7.append(el("small", null, "UTR " + r.upi_ref));
      const td8 = el("td"); td8.append(el("span", "badge-s " + r.status, r.status)); if (r.admin_note) td8.append(el("small", null, r.admin_note));
      const td9 = el("td"); const acts = el("div", "acts");
      if (r.status !== "approved") { const b = el("button", "ok", "Approve"); b.addEventListener("click", () => setStatus(r, "approved")); acts.append(b); }
      if (r.status !== "rejected") { const b = el("button", "no", "Reject"); b.addEventListener("click", () => { const note = prompt("Reason for rejecting (optional):", ""); if (note !== null) setStatus(r, "rejected", note); }); acts.append(b); }
      const d = el("button", "del", "Delete"); d.addEventListener("click", () => removeReg(r)); acts.append(d);
      td9.append(acts);
      tr.append(td1, td2, td3, td4, td5, td6, td7, td8, td9);
      tb.append(tr);
    });
  }

  async function setStatus(r, status, note) {
    const { error } = await sb.from("registrations").update({ status, admin_note: note || null, reviewed_at: new Date().toISOString() }).eq("id", r.id);
    if (error) return alert(error.message);
    Object.assign(r, { status, admin_note: note || null });
    renderKpis(); renderRows();
  }
  async function removeReg(r) {
    if (!confirm("Delete " + r.full_name + "'s registration for " + evName(r.event_slug) + "? This can't be undone.")) return;
    const { error } = await sb.from("registrations").delete().eq("id", r.id);
    if (error) return alert(error.message);
    regs = regs.filter(x => x.id !== r.id); renderKpis(); renderRows();
  }

  $("fEvent").addEventListener("change", renderRows);
  $("fSearch").addEventListener("input", renderRows);
  document.querySelectorAll("#fStatus button").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll("#fStatus button").forEach(x => x.classList.remove("on"));
    b.classList.add("on"); fStatus = b.dataset.s; renderRows();
  }));
  $("refresh").addEventListener("click", loadAll);
  $("closeShot").addEventListener("click", () => $("shot").close());
  $("shot").addEventListener("click", e => { if (e.target === $("shot")) $("shot").close(); });

  $("csv").addEventListener("click", () => {
    const cols = ["created_at", "full_name", "phone", "email", "event", "pass_type", "team_name", "pet_name", "amount", "upi_ref", "status", "admin_note"];
    const esc = v => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
    const lines = [cols.join(",")].concat(filtered().map(r => cols.map(c => esc(c === "event" ? evName(r.event_slug) : r[c])).join(",")));
    const a = el("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv" }));
    a.download = "sundaze-registrations-" + new Date().toISOString().slice(0, 10) + ".csv"; a.click();
  });

  // ---------- leaderboard ----------
  function renderBoard() {
    const slug = $("lbEvent").value; const ol = $("lbList"); ol.replaceChildren();
    board.filter(b => b.event_slug === slug).sort((a, b) => b.points - a.points).forEach(b => {
      const li = el("li");
      const name = el("span", null, b.player + (b.note ? " · " + b.note : ""));
      const pts = el("input"); pts.type = "number"; pts.value = b.points; pts.setAttribute("aria-label", "Points");
      pts.addEventListener("change", async () => { const { error } = await sb.from("leaderboard").update({ points: +pts.value, updated_at: new Date().toISOString() }).eq("id", b.id); if (error) return alert(error.message); b.points = +pts.value; renderBoard(); });
      const del = el("button", "del", "Remove");
      del.addEventListener("click", async () => { if (!confirm("Remove " + b.player + " from the leaderboard?")) return; const { error } = await sb.from("leaderboard").delete().eq("id", b.id); if (error) return alert(error.message); board = board.filter(x => x.id !== b.id); renderBoard(); });
      const right = el("span", "acts"); right.append(pts, del);
      li.append(name, right); ol.append(li);
    });
  }
  $("lbEvent").addEventListener("change", renderBoard);
  $("lbForm").addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.target;
    const row = { event_slug: f.event_slug.value, player: f.player.value.trim(), points: +f.points.value, note: f.note.value.trim() || null };
    const { data, error } = await sb.from("leaderboard").insert(row).select().single();
    if (error) return alert(error.message);
    board.push(data); f.player.value = ""; f.points.value = ""; f.note.value = ""; renderBoard();
  });

  // ---------- events open/close ----------
  function renderToggles() {
    const ul = $("evToggles"); ul.replaceChildren();
    events.forEach(ev => {
      const li = el("li"); const n = regs.filter(r => r.event_slug === ev.slug && r.status !== "rejected").length;
      li.append(el("span", null, ev.name + " · " + n));
      const b = el("button", "switch " + (ev.open ? "on" : "off"), ev.open ? "Open" : "Closed");
      b.addEventListener("click", async () => { const { error } = await sb.from("events").update({ open: !ev.open }).eq("slug", ev.slug); if (error) return alert(error.message); ev.open = !ev.open; renderToggles(); });
      li.append(b); ul.append(li);
    });
  }

  sb.auth.onAuthStateChange((evt) => { if (evt === "SIGNED_OUT") boot(); });
  boot();
})();
