(function () {
  const cfg = window.CC_CONFIG || {};
  const hasDb = cfg.supabaseUrl && cfg.supabaseAnonKey;
  const headers = hasDb ? { apikey: cfg.supabaseAnonKey, Authorization: "Bearer " + cfg.supabaseAnonKey, "Content-Type": "application/json" } : {};

  // nav
  const nav = document.querySelector(".nav");
  const links = document.querySelector(".links");
  addEventListener("scroll", () => nav.classList.toggle("scrolled", scrollY > 40), { passive: true });
  document.querySelector(".menu").addEventListener("click", () => links.classList.toggle("open"));
  links.querySelectorAll("a").forEach(a => a.addEventListener("click", () => links.classList.remove("open")));
  document.getElementById("yr").textContent = new Date().getFullYear();

  // reveal on scroll
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .15 });
  document.querySelectorAll(".reveal").forEach(el => io.observe(el));

  // directory
  let all = [], type = "all";
  const grid = document.getElementById("listings"), empty = document.getElementById("empty"), q = document.getElementById("q");

  function card(l) {
    const el = document.createElement("article");
    el.className = "listing";
    const tag = document.createElement("span");
    tag.className = "tag " + (l.type === "Restaurant" ? "Restaurant" : "");
    tag.textContent = l.type;
    const h = document.createElement("h3"); h.textContent = l.business_name;
    const m = document.createElement("p"); m.className = "meta"; m.textContent = [l.area, l.cuisine].filter(Boolean).join(" · ");
    el.append(tag, h, m);
    if (l.founding) { const b = document.createElement("span"); b.className = "badge"; b.textContent = "★ Founding member"; el.append(b); }
    if (l.link) {
      const href = l.link.startsWith("@") ? "https://instagram.com/" + l.link.slice(1) : l.link;
      if (/^https:\/\//.test(href)) { const a = document.createElement("a"); a.href = href; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Visit →"; el.append(a); }
    }
    return el;
  }
  function render() {
    const s = q.value.trim().toLowerCase();
    const list = all.filter(l => (type === "all" || l.type === type || (type === "Restaurant" && l.type !== "Cafe")) &&
      (!s || [l.business_name, l.area, l.cuisine].join(" ").toLowerCase().includes(s)));
    grid.replaceChildren(...list.map(card));
    empty.classList.toggle("show", list.length === 0);
  }
  q.addEventListener("input", render);
  document.querySelectorAll(".chip").forEach(c => c.addEventListener("click", () => {
    document.querySelectorAll(".chip").forEach(x => x.classList.remove("active"));
    c.classList.add("active"); type = c.dataset.type; render();
  }));
  async function load() {
    if (hasDb) {
      try {
        const r = await fetch(cfg.supabaseUrl + "/rest/v1/listings?select=id,business_name,type,area,cuisine,link,founding&order=business_name", { headers });
        if (r.ok) all = await r.json();
      } catch (e) { /* show empty state */ }
    }
    render();
  }
  load();

  // join form
  const form = document.getElementById("joinForm"), msg = document.getElementById("formMsg");
  form.addEventListener("submit", async e => {
    e.preventDefault();
    msg.className = "form-msg";
    if (!form.checkValidity()) { msg.textContent = "Please fill in the required fields and tick the consent box."; msg.classList.add("err"); return; }
    const d = Object.fromEntries(new FormData(form));
    d.consent = true;
    const btn = form.querySelector("button"); btn.disabled = true; btn.textContent = "Submitting…";
    try {
      if (!hasDb) throw new Error("no backend");
      const r = await fetch(cfg.supabaseUrl + "/rest/v1/listings", { method: "POST", headers: { ...headers, Prefer: "return=minimal" }, body: JSON.stringify(d) });
      if (!r.ok) throw new Error(await r.text());
      form.reset();
      msg.textContent = "Thank you! We'll call you soon to verify your listing.";
      msg.classList.add("ok");
    } catch (err) {
      msg.textContent = "Sorry, listings can't be submitted right now. Please try again shortly.";
      msg.classList.add("err");
    } finally { btn.disabled = false; btn.textContent = "Submit my listing"; }
  });
})();
