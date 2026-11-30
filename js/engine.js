/*
 * Engine penerjemah Indonesia -> Ngapak (Banyumasan), berbasis kamus + aturan.
 *
 * Alur per kalimat:
 *   1. Tokenisasi (kata, spasi, angka, tanda baca)
 *   2. Pencocokan frasa terpanjang dulu (mis. "tidak apa-apa" -> "ora papa")
 *   3. Aturan konteks kalimat (sangat X -> X banget, "lagi" di akhir -> maning, dst.)
 *   4. Per kata: kamus langsung -> kalau tidak ada, bongkar imbuhan Indonesia
 *      (me-, di-, ber-, ter-, ke-an, -kan, -i, -an, -nya, -ku, -mu),
 *      terjemahkan kata dasarnya, lalu pasang imbuhan Ngapak (N-, di-, -na, -i, -e)
 *   5. Kata yang tidak dikenali dibiarkan dan ditandai
 */
(function (root) {
  const isNode = typeof module !== "undefined" && module.exports;
  const CORE = isNode ? require("./kamus.js") : root.NGAPAK_DATA;
  const TAMBAHAN_TXT = isNode ? require("./kamus-tambahan.js") : root.NGAPAK_TAMBAHAN || "";
  const JAWA_TXT = isNode ? require("./kamus-jawa.js") : root.NGAPAK_JAWA || "";

  // ---------- Parser format ringkas ("a/b = x", "x ~ y", "k | act | tr") ----------
  function parseVal(v) {
    v = v.trim();
    if (v.includes("~")) { const [a, b] = v.split("~").map((x) => x.trim()); return { santai: a, sopan: b || a }; }
    if (v.includes("|")) {
      const [k, act, tr] = v.split("|").map((x) => x.trim());
      const o = { k }; if (act) o.act = act; if (tr) o.tr = tr; return o;
    }
    return v;
  }
  function parseBlock(txt) {
    const kata = {}, frasa = {};
    let section = "kata";
    for (let line of (txt || "").split("\n")) {
      line = line.trim();
      if (!line || line.startsWith("#")) continue;
      if (line === "@frasa") { section = "frasa"; continue; }
      const eq = line.indexOf("=");
      if (eq < 0) continue;
      const val = parseVal(line.slice(eq + 1));
      for (let key of line.slice(0, eq).split("/")) {
        key = key.trim().toLowerCase();
        if (!key) continue;
        const target = section === "frasa" || key.includes(" ") ? frasa : kata;
        if (!(key in target)) target[key] = val; // yang pertama menang
      }
    }
    return { kata, frasa };
  }

  const TAMBAHAN = parseBlock(TAMBAHAN_TXT);
  const JW = parseBlock(JAWA_TXT);
  const DATA = {
    KAMUS: Object.assign({}, TAMBAHAN.kata, CORE.KAMUS),
    FRASA: Object.assign({}, TAMBAHAN.frasa, CORE.FRASA),
    JAWA: JW.kata,
    JAWA_FRASA: JW.frasa,
  };

  // Semua kata Ngapak yang dikenal (untuk mengenali input yang sudah Ngapak / Jawa)
  const NGAPAK_SET = new Set();
  const addVals = (v) => {
    if (v == null) return;
    const vals = typeof v === "string" ? [v] : [v.k, v.act, v.tr, v.santai, v.sopan];
    // hanya terjemahan satu kata, supaya kata Indonesia di dalam frasa ("rumah makan") tidak ikut terhitung Ngapak
    vals.forEach((x) => x && !/\s/.test(x.trim()) && NGAPAK_SET.add(x.trim().toLowerCase()));
  };
  [DATA.KAMUS, DATA.FRASA, DATA.JAWA, DATA.JAWA_FRASA].forEach((d) => Object.values(d).forEach(addVals));

  const VOKAL = "aiueo";
  const isV = (c) => VOKAL.includes(c);
  const countV = (w) => (w.match(/[aiueo]/g) || []).length;

  // ---------- Morfologi Ngapak ----------

  // Nasalisasi awalan N- (kirim -> ngirim, tulis -> nulis, sapu -> nyapu, waca -> maca)
  function nasal(w) {
    if (!w || w.includes(" ")) return w;
    if (/^(ng|ny|m|n)/.test(w) && !/^n[aiueo]?$/.test(w)) return w;
    if (countV(w) <= 1) return "nge" + w; // kata sesuku: cet -> ngecet, sog -> ngesog
    const c = w[0], r = w.slice(1);
    if (isV(c)) return "ng" + w;
    switch (c) {
      case "k": return "ng" + r;
      case "p": return "m" + r;
      case "t": return "n" + r;
      case "s": case "c": return "ny" + r;
      case "w": return "m" + r;
      case "b": return "m" + w;
      case "d": case "j": return "n" + w;
      case "g": case "l": case "r": case "y": return "ng" + w;
      case "h": return "ng" + r;
      default: return w;
    }
  }

  // Akhiran -na (≈ -kan): lebok -> lebokna, tuku -> tukokna, bali -> balekna
  function addNa(w) {
    if (w.includes(" ")) return w;
    const l = w.slice(-1);
    if (l === "u") return w.slice(0, -1) + "okna";
    if (l === "i") return w.slice(0, -1) + "ekna";
    if (isV(l)) return w + "kna";
    return w + "na";
  }

  // Akhiran -i: resik -> resiki, gawa -> gawani
  function addI(w) {
    if (w.includes(" ")) return w;
    if (w.endsWith("i")) return w; // wenehi, goleti, tulungi
    const l = w.slice(-1);
    if (isV(l)) return w + "ni";
    return w + "i";
  }

  // -e (≈ -nya): umah -> umahe, buku -> bukune
  function addE(w) {
    const parts = w.split(" ");
    let last = parts.pop();
    last = isV(last.slice(-1)) ? last + "ne" : last + "e";
    return [...parts, last].join(" ");
  }

  // -an: gawe -> gawean, tuku -> tukon
  function addAn(w) {
    if (w.includes(" ")) return w;
    const l = w.slice(-1);
    if (l === "a") return w + "n";
    if (l === "u") return w.slice(0, -1) + "on";
    if (l === "i") return w.slice(0, -1) + "en";
    return w + "an";
  }

  // ke-...-en: panas -> kepanasen, suwe -> kesuwen
  function keEn(w) {
    if (w.includes(" ")) return "ke" + w;
    const pre = isV(w[0]) ? "k" : "ke";
    const l = w.slice(-1);
    if (l === "e") return pre + w + "n";
    if (isV(l)) return pre + w + "nen";
    return pre + w + "en";
  }

  // ---------- Kamus ----------

  let custom = {}, customJw = {};
  function setCustom(obj, jwObj) { custom = obj || {}; if (jwObj) customJw = jwObj; }

  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  function resolveVal(v, mode) {
    if (v == null) return null;
    if (typeof v === "string") return { k: v };
    if (v.santai || v.sopan) return { k: v[mode] || v.santai };
    return v;
  }
  function lookup(w, mode) {
    if (has(custom, w)) return resolveVal(custom[w], mode);
    if (has(DATA.KAMUS, w)) return resolveVal(DATA.KAMUS[w], mode);
    return null;
  }
  function lookupJw(w, mode) {
    if (has(customJw, w)) return resolveVal(customJw[w], mode);
    if (has(DATA.JAWA, w)) return resolveVal(DATA.JAWA[w], mode);
    return null;
  }
  function lookupFrasa(p, mode, lang) {
    const id = () => (has(custom, p) && p.includes(" ") ? resolveVal(custom[p], mode) : has(DATA.FRASA, p) ? resolveVal(DATA.FRASA[p], mode) : null);
    const jw = () => (has(customJw, p) && p.includes(" ") ? resolveVal(customJw[p], mode) : has(DATA.JAWA_FRASA, p) ? resolveVal(DATA.JAWA_FRASA[p], mode) : null);
    return lang === "jw" ? jw() || id() : id() || jw();
  }

  // ---------- Bongkar imbuhan Indonesia ----------

  function prefixCandidates(w) {
    const out = [{ pre: "", root: w }];
    const add = (pre, root) => { if (root.length >= 2) out.push({ pre, root }); };
    // me- / meN-
    if (w.startsWith("menge")) add("me", w.slice(5));
    if (w.startsWith("meny")) add("me", "s" + w.slice(4));
    if (w.startsWith("meng")) { add("me", w.slice(4)); add("me", "k" + w.slice(4)); }
    if (w.startsWith("mem")) { add("me", w.slice(3)); add("me", "p" + w.slice(3)); }
    if (w.startsWith("men")) { add("me", w.slice(3)); add("me", "t" + w.slice(3)); }
    if (w.startsWith("me")) add("me", w.slice(2));
    // di-, ter-, ber-, ke-, se-, pe-
    if (w.startsWith("diper")) add("di", w.slice(5));
    if (w.startsWith("di")) add("di", w.slice(2));
    if (w.startsWith("ter")) add("ter", w.slice(3));
    if (w.startsWith("ber")) add("ber", w.slice(3));
    if (w.startsWith("be")) add("ber", w.slice(2));
    if (w.startsWith("ke")) add("ke", w.slice(2));
    if (w.startsWith("se")) add("se", w.slice(2));
    if (w.startsWith("peng")) { add("pe", w.slice(4)); add("pe", "k" + w.slice(4)); }
    if (w.startsWith("peny")) add("pe", "s" + w.slice(4));
    if (w.startsWith("pem")) { add("pe", w.slice(3)); add("pe", "p" + w.slice(3)); }
    if (w.startsWith("pen")) { add("pe", w.slice(3)); add("pe", "t" + w.slice(3)); }
    if (w.startsWith("per")) add("pe", w.slice(3));
    if (w.startsWith("pe")) add("pe", w.slice(2));
    return out;
  }

  function analyze(w, mode) {
    const clitics = [["nya", "nya"], ["ku", "ku"], ["mu", "mu"], ["lah", ""], ["kah", ""]];
    const suffixes = [["kan", "kan"], ["an", "an"], ["i", "i"]];
    const found = [];
    const tryForms = (base, clitic) => {
      const sufOpts = [{ suf: "", stem: base }];
      for (const [s] of suffixes)
        if (base.endsWith(s) && base.length - s.length >= 3) sufOpts.push({ suf: s, stem: base.slice(0, -s.length) });
      for (const so of sufOpts)
        for (const pc of prefixCandidates(so.stem)) {
          const e = lookup(pc.root, mode);
          if (e) found.push({ ...pc, suf: so.suf, clitic, entry: e });
        }
    };
    tryForms(w, "");
    for (const [c] of clitics)
      if (w.endsWith(c) && w.length - c.length >= 2) tryForms(w.slice(0, -c.length), c);

    if (!found.length) return null;
    // Pilih analisis dengan imbuhan paling sedikit, lalu akar paling panjang
    const cost = (f) => (f.pre ? 1 : 0) + (f.suf ? 1 : 0) + (f.clitic ? 1 : 0);
    found.sort((a, b) => cost(a) - cost(b) || b.root.length - a.root.length);
    // Hindari analisis yang tidak masuk akal (mis. ke- tanpa -an, pe- tanpa -an)
    const valid = found.filter((f) =>
      !((f.pre === "ke" || f.pre === "pe") && f.suf !== "an") &&
      !(f.pre === "se" && f.suf) &&
      !(f.pre === "ber" && f.suf === "kan") &&
      !(f.pre === "" && f.suf === "an" && f.root.length < 3));
    return valid[0] || null;
  }

  function buildMorph(a, mode) {
    const e = a.entry;
    const base = e.k;
    const tr = e.tr || base;
    let out;
    switch (a.pre) {
      case "me":
        if (a.suf === "kan") out = addNa(nasal(tr));
        else if (a.suf === "i") out = addI(nasal(tr));
        else out = e.act || nasal(base);
        break;
      case "di":
        if (a.suf === "kan") out = "di" + addNa(tr);
        else if (a.suf === "i") out = "di" + addI(tr);
        else out = "di" + tr;
        break;
      case "ter": out = "ke" + tr; break;
      case "ber": out = base; break;
      case "ke": out = keEn(base); break;
      case "se": out = "se" + base; break;
      case "pe": out = addAn(tr); break;
      default:
        if (a.suf === "kan") out = addNa(tr);
        else if (a.suf === "i") out = addI(tr);
        else if (a.suf === "an") out = addAn(base);
        else out = base;
    }
    if (a.clitic === "nya") out = addE(out);
    else if (a.clitic === "ku") out = out.includes(" ") ? out + " nyong" : out + "ku";
    else if (a.clitic === "mu") out = mode === "sopan" ? addE(out) + " rika" : (out.includes(" ") ? out + " ko" : out + "mu");
    return out;
  }

  // ---------- Terjemah satu kata (Indonesia) ----------

  function translateWordId(lw, mode) {
    const direct = lookup(lw, mode);
    if (direct) return { text: direct.k, kind: "kamus" };

    // reduplikasi: anak-anak -> bocah-bocah
    if (lw.includes("-")) {
      const parts = lw.split("-");
      const res = parts.map((p) => translateWordId(p, mode));
      if (res.every((r) => r.kind !== "unknown"))
        return { text: res.map((r) => r.text).join("-"), kind: "imbuhan" };
    }

    const a = analyze(lw, mode);
    if (a) {
      const note = [a.pre && a.pre + "-", a.root, a.suf && "-" + a.suf, a.clitic && "-" + a.clitic].filter(Boolean).join(" ");
      return { text: buildMorph(a, mode), kind: "imbuhan", note };
    }
    return { text: lw, kind: "unknown" };
  }

  // ---------- Terjemah satu kata (Jawa / Ngapak) ----------

  // Logat wetanan menulis "o" untuk bunyi /ɔ/ di suku terbuka: sego -> sega, dowo -> dawa, lungo -> lunga
  function oToA(w) {
    if (!/[^aiueo]o$/.test(w)) return null;
    let c = w.slice(0, -1) + "a";
    const m = c.match(/^(.*[^aiueo])o([^aiueo]+a)$/); // dowo -> dawa (o kedua dari belakang)
    const c2 = m ? m[1] + "a" + m[2] : null;
    if (c2 && NGAPAK_SET.has(c2)) return c2;
    if (NGAPAK_SET.has(c)) return c;
    return null;
  }

  // Cari padanan Ngapak untuk akar kata Jawa
  function jwRoot(r, mode) {
    const e = lookupJw(r, mode);
    if (e) return { k: e.k, tr: e.tr || e.k };
    if (NGAPAK_SET.has(r)) return { k: r, tr: r };
    const o = oToA(r);
    if (o) return { k: o, tr: o };
    const id = lookup(r, mode);
    if (id) return { k: id.k, tr: id.tr || id.k };
    return null;
  }

  function translateWordJw(lw, mode, allowIndo = true) {
    const e = lookupJw(lw, mode);
    if (e) return { text: e.k, kind: e.k === lw ? "ngapak" : "jawa" };
    if (NGAPAK_SET.has(lw)) return { text: lw, kind: "ngapak" };

    if (lw.includes("-")) {
      const res = lw.split("-").map((p) => translateWordJw(p, mode, allowIndo));
      if (res.every((r) => r.kind !== "unknown")) return { text: res.map((r) => r.text).join("-"), kind: "jawa" };
    }

    // -ke / -ake / -kake  ->  -na   (jupukke -> jukutna, dibalekake -> dibalekna)
    let m = lw.match(/^(di)?(.{3,}?)(kake|ake|ke)$/);
    if (m) {
      const r = jwRoot(m[2], mode);
      if (r && !r.tr.includes(" ")) {
        const t = r.tr;
        const out = (m[1] || "") + (/[aiueo]$/.test(t) ? t + "kna" : t + "na");
        return { text: out, kind: "jawa", note: "-" + m[3] + " → -na" };
      }
    }
    // -e / -ne / -ipun / -nipun (milik) ; -ku ; -mu
    m = lw.match(/^(.{2,}?)(nipun|ipun|ne|e|ku|mu)$/);
    if (m) {
      const r = jwRoot(m[1], mode);
      if (r) {
        let out;
        if (m[2] === "ku") out = r.k + "ku";
        else if (m[2] === "mu") out = mode === "sopan" ? addE(r.k) + " rika" : r.k + "mu";
        else out = addE(r.k);
        return { text: out, kind: "jawa", note: "-" + m[2] };
      }
    }
    // di- (dijupuk -> dijukut)
    m = lw.match(/^di(.{3,})$/);
    if (m) {
      const r = jwRoot(m[1], mode);
      if (r && !r.tr.includes(" ")) return { text: "di" + r.tr, kind: "jawa", note: "di-" };
    }
    const o = oToA(lw);
    if (o) return { text: o, kind: "jawa", note: "o → a (logat ngapak)" };

    if (allowIndo) {
      const id = translateWordId(lw, mode);
      if (id.kind !== "unknown") return id;
    }
    return { text: lw, kind: "unknown" };
  }

  function translateWord(lw, mode, lang) {
    if (lang === "jw") return translateWordJw(lw, mode, true);
    const id = translateWordId(lw, mode);
    if (id.kind !== "unknown") return id;
    const jw = translateWordJw(lw, mode, false);
    return jw.kind !== "unknown" ? jw : id;
  }

  // ---------- Deteksi bahasa input ----------

  function detectLang(text) {
    const words = (text.toLowerCase().match(/[a-zà-ÿ]+(?:-[a-zà-ÿ]+)*/g) || []);
    let id = 0, jw = 0;
    for (const w of words) {
      const idKnown = has(DATA.KAMUS, w) || has(custom, w) || !!analyze(w, "santai");
      const jwKnown = has(DATA.JAWA, w) || has(customJw, w) || NGAPAK_SET.has(w) ||
        translateWordJw(w, "santai", false).kind !== "unknown";
      if (jwKnown && !idKnown) jw++;
      else if (idKnown && !jwKnown) id++;
    }
    return { lang: jw > id ? "jw" : "id", id, jw };
  }

  // ---------- Tokenisasi ----------

  function tokenize(text) {
    const re = /[A-Za-zÀ-ÿ]+(?:-[A-Za-zÀ-ÿ]+)*|\d+(?:[.,]\d+)*|\s+|[^\sA-Za-zÀ-ÿ\d]/g;
    const toks = [];
    let m;
    while ((m = re.exec(text))) {
      const t = m[0];
      let type = "punct";
      if (/^\s+$/.test(t)) type = "space";
      else if (/^\d/.test(t)) type = "num";
      else if (/^[A-Za-zÀ-ÿ]/.test(t)) type = "word";
      toks.push({ t, type });
    }
    return toks;
  }

  function matchCase(src, out) {
    if (!out) return out;
    if (src.length > 1 && src === src.toUpperCase() && /[A-Z]/.test(src)) return out.toUpperCase();
    if (src[0] === src[0].toUpperCase() && src[0] !== src[0].toLowerCase())
      return out[0].toUpperCase() + out.slice(1);
    return out;
  }

  const SENTENCE_END = /[.!?\n]/;
  const TIME_WORDS = new Set(["kemarin", "tadi", "besok", "sekarang", "nanti", "pagi", "siang", "sore", "malam", "kemarin,"]);
  const BEFORE_TEMBE = new Set(["aku", "saya", "gue", "kamu", "kau", "anda", "dia", "ia", "kita", "kami", "mereka", "kalian", "beliau",
    "yang", "masih", "juga", "ini", "itu", "kan", "dan", "tapi", "kalau", "jika", "karena", "kalo", "ibu", "bapak", "ayah", "adik", "kakak"]);
  const NOT_VERB_AFTER = new Set(["ini", "itu", "yang", "dari", "milik", "punya", "saja", "aja", "banget", "sekali", "dan", "atau"]);

  // ---------- Terjemah teks ----------

  function translate(text, opts = {}) {
    const mode = opts.mode === "sopan" ? "sopan" : "santai";
    const detected = detectLang(text);
    const lang = opts.source === "id" || opts.source === "jw" ? opts.source : detected.lang;
    const toks = tokenize(text);
    const out = []; // { text, src, kind, note }

    // index kata saja (untuk frasa & konteks)
    const wordIdx = [];
    toks.forEach((tk, i) => { if (tk.type === "word") wordIdx.push(i); });

    // apakah dua kata berurutan hanya dipisah spasi (masih satu klausa)?
    const adjacent = (i, j) => {
      for (let x = i + 1; x < j; x++) if (toks[x].type !== "space") return false;
      return true;
    };
    const clauseEndAfter = (ti) => {
      for (let x = ti + 1; x < toks.length; x++) {
        if (toks[x].type === "space") continue;
        if (toks[x].type === "word" || toks[x].type === "num") return false;
        return true; // tanda baca
      }
      return true;
    };
    const atSentenceStart = (ti) => {
      for (let x = ti - 1; x >= 0; x--) {
        if (toks[x].type === "space") continue;
        return toks[x].type === "punct" && SENTENCE_END.test(toks[x].t);
      }
      return true;
    };

    const consumed = new Set();
    const result = new Array(toks.length).fill(null);
    const suffixAfter = {}; // tokenIndex -> " banget"

    for (let wi = 0; wi < wordIdx.length; wi++) {
      const ti = wordIdx[wi];
      if (consumed.has(ti)) continue;
      const lw = toks[ti].t.toLowerCase();

      // 1. Frasa terpanjang (maks 4 kata)
      let matched = false;
      for (let n = Math.min(4, wordIdx.length - wi); n >= 2; n--) {
        const span = wordIdx.slice(wi, wi + n);
        let ok = true;
        for (let k = 1; k < span.length; k++) if (!adjacent(span[k - 1], span[k])) { ok = false; break; }
        if (!ok) continue;
        const phrase = span.map((x) => toks[x].t.toLowerCase()).join(" ");
        const f = lookupFrasa(phrase, mode, lang);
        if (f) {
          result[ti] = { text: matchCase(toks[ti].t, f.k), src: span.map((x) => toks[x].t).join(" "), kind: "frasa" };
          span.slice(1).forEach((x) => consumed.add(x));
          // hapus spasi di dalam frasa
          for (let x = span[0] + 1; x < span[span.length - 1]; x++) if (toks[x].type === "space") consumed.add(x);
          wi += n - 1;
          matched = true;
          break;
        }
      }
      if (matched) continue;

      const nextTi = wordIdx[wi + 1];
      const prevTi = wordIdx[wi - 1];
      const hasNext = nextTi != null && adjacent(ti, nextTi);

      // 2. Aturan konteks (khusus input Indonesia)
      if (lang === "id") {
      // "sangat/amat/sungguh X" -> "X banget"
      if ((lw === "sangat" || lw === "amat" || lw === "sungguh") && hasNext) {
        consumed.add(ti);
        for (let x = ti + 1; x < nextTi; x++) consumed.add(x);
        suffixAfter[nextTi] = { text: " banget", rule: "sangat X → X banget" };
        // pindahkan kapital ke kata berikutnya kalau di awal kalimat
        if (atSentenceStart(ti)) toks[nextTi].capNext = true;
        continue;
      }
      // "X sekali" -> "X banget"
      if (lw === "sekali" && prevTi != null && adjacent(prevTi, ti)) {
        const p = toks[prevTi].t.toLowerCase();
        if (!["satu", "se"].includes(p) && toks[prevTi].type === "word") {
          result[ti] = { text: "banget", src: toks[ti].t, kind: "aturan", note: "X sekali → X banget" };
          continue;
        }
      }
      if (lw === "sekali") {
        result[ti] = { text: matchCase(toks[ti].t, "sepisan"), src: toks[ti].t, kind: "aturan", note: "sekali (satu kali) → sepisan" };
        continue;
      }
      // "lagi": di akhir klausa = maning (makan lagi), di depan kata kerja = lagi (sedang)
      if (lw === "lagi") {
        const end = clauseEndAfter(ti);
        const t = end ? "maning" : "lagi";
        result[ti] = { text: matchCase(toks[ti].t, t), src: toks[ti].t, kind: "aturan", note: end ? "lagi (lagi/ulang) → maning" : "lagi (sedang) → lagi" };
        continue;
      }
      // "baru": sebelum kata kerja = tembe (baru datang), selain itu = anyar (baju baru)
      if (lw === "baru") {
        const nextW = hasNext ? toks[nextTi].t.toLowerCase() : null;
        const verbal = hasNext && !NOT_VERB_AFTER.has(nextW) && !TIME_WORDS.has(nextW);
        const prevW = prevTi != null && adjacent(prevTi, ti) ? toks[prevTi].t.toLowerCase() : null;
        // "baru" = tembe kalau didahului subjek/kata tugas (aku baru datang), bukan kata benda (sepeda baru)
        const prevOk = !prevW || BEFORE_TEMBE.has(prevW) || /^[A-Z]/.test(toks[prevTi].t);
        const t = verbal && prevOk ? "tembe" : "anyar";
        result[ti] = { text: matchCase(toks[ti].t, t), src: toks[ti].t, kind: "aturan", note: t === "tembe" ? "baru + kata kerja → tembe" : "baru (anyar) → anyar" };
        continue;
      }
      } // akhir aturan Indonesia

      // 3. Kata biasa
      const r = translateWord(lw, mode, lang);
      let text = r.text;
      let kind = r.kind;
      // nama diri (kapital di tengah kalimat) yang tidak dikenal: biarkan
      if (kind === "unknown" && /^[A-Z]/.test(toks[ti].t) && !atSentenceStart(ti)) kind = "nama";
      text = kind === "unknown" || kind === "nama" ? toks[ti].t : matchCase(toks[ti].t, text);
      if (toks[ti].capNext) text = text[0].toUpperCase() + text.slice(1);
      result[ti] = { text, src: toks[ti].t, kind, note: r.note };
    }

    // susun output
    for (let i = 0; i < toks.length; i++) {
      if (consumed.has(i)) continue;
      if (result[i]) out.push(result[i]);
      else out.push({ text: toks[i].t, src: toks[i].t, kind: toks[i].type === "word" ? "unknown" : "lain" });
      if (suffixAfter[i]) out.push({ text: suffixAfter[i].text, src: "sangat", kind: "aturan", note: suffixAfter[i].rule });
    }
    out.lang = lang;
    out.detected = detected;
    return out;
  }

  function translateText(text, opts) {
    return translate(text, opts).map((p) => p.text).join("");
  }

  const api = { translate, translateText, setCustom, detectLang, nasal, addNa, addI, addE, analyze, tokenize, DATA, NGAPAK_SET };
  if (isNode) module.exports = api;
  else root.NgapakEngine = api;
})(typeof window !== "undefined" ? window : globalThis);
