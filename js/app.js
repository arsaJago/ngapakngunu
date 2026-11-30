(function () {
  const E = window.NgapakEngine;
  const D = window.NGAPAK_DATA;
  const STORE_KEY = "ngapakin.custom.v1";
  const $ = (s) => document.querySelector(s);

  // ---------- Penyimpanan kata tambahan ----------
  function loadCustom() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveCustom(obj) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(obj)); } catch (e) { /* storage tidak tersedia */ }
  }
  let custom = loadCustom();
  E.setCustom(custom);

  let mode = "santai";

  // ---------- Toast ----------
  let toastTimer;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 1800);
  }

  // ---------- Terjemah ----------
  const input = $("#input");
  const output = $("#output");
  const KIND_LABEL = { frasa: "frasa", kamus: "kamus", imbuhan: "imbuhan", aturan: "aturan", unknown: "belum ada di kamus", nama: "nama" };

  function esc(s) {
    return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function render() {
    const text = input.value;
    $("#charCount").textContent = text.length + " karakter";
    if (!text.trim()) {
      output.innerHTML = '<span class="placeholder">Hasil terjemahan muncul di sini.</span>';
      $("#unknownBox").hidden = true;
      return;
    }
    const parts = E.translate(text, { mode });
    const unknown = new Set();
    output.innerHTML = parts.map((p) => {
      if (p.kind === "lain") return esc(p.text);
      if (p.kind === "unknown") unknown.add(p.src.toLowerCase());
      let tip = p.src && p.src.toLowerCase() !== p.text.trim().toLowerCase() ? p.src + " → " + p.text.trim() : "";
      if (p.note) tip += (tip ? " · " : "") + p.note;
      tip += (tip ? " · " : "") + (KIND_LABEL[p.kind] || p.kind);
      return `<span class="w ${p.kind}" data-tip="${esc(tip)}">${esc(p.text)}</span>`;
    }).join("");

    const box = $("#unknownBox");
    const list = $("#unknownList");
    if (unknown.size) {
      box.hidden = false;
      list.innerHTML = [...unknown].map((u) => `<button data-word="${esc(u)}">${esc(u)}</button>`).join("");
    } else box.hidden = true;
  }

  let debounce;
  input.addEventListener("input", () => { clearTimeout(debounce); debounce = setTimeout(render, 120); });

  $("#clearBtn").addEventListener("click", () => { input.value = ""; render(); input.focus(); });
  $("#copyBtn").addEventListener("click", async () => {
    const txt = output.innerText.trim();
    if (!txt || output.querySelector(".placeholder")) return;
    try { await navigator.clipboard.writeText(txt); toast("Disalin ✓"); }
    catch (e) {
      const r = document.createRange(); r.selectNodeContents(output);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      toast("Teks sudah dipilih, tekan Ctrl+C");
    }
  });

  document.querySelectorAll(".mode-btn").forEach((b) =>
    b.addEventListener("click", () => {
      document.querySelectorAll(".mode-btn").forEach((x) => x.classList.toggle("active", x === b));
      mode = b.dataset.mode;
      render();
    })
  );

  const hlToggle = $("#showHighlight");
  function applyHl() {
    output.classList.toggle("hl", hlToggle.checked);
    $("#legend").classList.toggle("off", !hlToggle.checked);
  }
  hlToggle.addEventListener("change", applyHl);
  applyHl();

  document.querySelectorAll(".chip").forEach((c) =>
    c.addEventListener("click", () => { input.value = c.textContent; render(); })
  );

  $("#unknownList").addEventListener("click", (e) => {
    const w = e.target.dataset && e.target.dataset.word;
    if (!w) return;
    switchTab("kamus");
    $("#addIndo").value = w;
    $("#addNgapak").value = "";
    $("#addNgapak").focus();
  });

  // ---------- Tab ----------
  function switchTab(name) {
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === name));
    document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("active", p.id === "tab-" + name));
    if (name === "kamus") renderKamus();
  }
  document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => switchTab(t.dataset.tab)));

  // ---------- Kamus ----------
  function valText(v) {
    if (typeof v === "string") return v;
    if (v.santai || v.sopan) return (v.santai || "") + (v.sopan ? " / " + v.sopan : "");
    let s = v.k;
    if (v.act && v.act !== v.k) s += " (aktif: " + v.act + ")";
    return s;
  }
  function allEntries() {
    const rows = [];
    for (const [k, v] of Object.entries(D.KAMUS)) if (!(k in custom)) rows.push({ id: k, ng: valText(v), type: "kata", mine: false });
    for (const [k, v] of Object.entries(D.FRASA)) if (!(k in custom)) rows.push({ id: k, ng: valText(v), type: "frasa", mine: false });
    for (const [k, v] of Object.entries(custom)) rows.push({ id: k, ng: valText(v), type: k.includes(" ") ? "frasa" : "kata", mine: true });
    return rows.sort((a, b) => (b.mine - a.mine) || a.id.localeCompare(b.id));
  }

  function renderKamus() {
    const q = $("#search").value.trim().toLowerCase();
    const rows = allEntries().filter((r) => !q || r.id.includes(q) || r.ng.toLowerCase().includes(q));
    $("#kamusCount").textContent = rows.length + " entri";
    $("#kamusBody").innerHTML = rows.slice(0, 600).map((r) => `
      <tr>
        <td>${esc(r.id)}</td>
        <td>${esc(r.ng)}</td>
        <td><span class="tag ${r.mine ? "mine" : ""}">${r.mine ? "tambahanmu" : r.type}</span></td>
        <td>${r.mine ? `<button class="del" data-del="${esc(r.id)}">hapus</button>` : `<button class="del" data-edit="${esc(r.id)}">ubah</button>`}</td>
      </tr>`).join("");
  }
  $("#search").addEventListener("input", renderKamus);

  $("#kamusBody").addEventListener("click", (e) => {
    const del = e.target.dataset.del, edit = e.target.dataset.edit;
    if (del) {
      delete custom[del];
      saveCustom(custom); E.setCustom(custom);
      renderKamus(); render();
      toast("Dihapus dari kata tambahan");
    } else if (edit) {
      $("#addIndo").value = edit;
      $("#addNgapak").value = "";
      $("#addNgapak").focus();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });

  $("#addForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const id = $("#addIndo").value.trim().toLowerCase().replace(/\s+/g, " ");
    const ng = $("#addNgapak").value.trim().replace(/\s+/g, " ");
    if (!id || !ng) return;
    custom[id] = ng;
    saveCustom(custom); E.setCustom(custom);
    $("#addIndo").value = ""; $("#addNgapak").value = "";
    renderKamus(); render();
    toast(`Tersimpan: ${id} → ${ng}`);
  });

  $("#exportBtn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(custom, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "kamus-tambahan-ngapak.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  $("#importFile").addEventListener("change", (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const obj = JSON.parse(reader.result);
        let n = 0;
        for (const [k, v] of Object.entries(obj)) if (typeof v === "string") { custom[k.toLowerCase()] = v; n++; }
        saveCustom(custom); E.setCustom(custom);
        renderKamus(); render();
        toast(n + " kata diimpor");
      } catch (err) { toast("File JSON tidak valid"); }
    };
    reader.readAsText(f);
    e.target.value = "";
  });

  // awal
  input.value = "Aku lapar sekali, mau makan dulu. Kamu mau ke mana?";
  render();
})();
