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
  const DATA = isNode ? require("./kamus.js") : root.NGAPAK_DATA;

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

  let custom = {};
  function setCustom(obj) { custom = obj || {}; }

  function resolveVal(v, mode) {
    if (v == null) return null;
    if (typeof v === "string") return { k: v };
    if (v.santai || v.sopan) return { k: v[mode] || v.santai };
    return v;
  }
  function lookup(w, mode) {
    if (Object.prototype.hasOwnProperty.call(custom, w)) return resolveVal(custom[w], mode);
    if (Object.prototype.hasOwnProperty.call(DATA.KAMUS, w)) return resolveVal(DATA.KAMUS[w], mode);
    return null;
  }
  function lookupFrasa(p, mode) {
    if (Object.prototype.hasOwnProperty.call(custom, p) && p.includes(" ")) return resolveVal(custom[p], mode);
    if (Object.prototype.hasOwnProperty.call(DATA.FRASA, p)) return resolveVal(DATA.FRASA[p], mode);
    return null;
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

  // ---------- Terjemah satu kata ----------

  function translateWord(lw, mode) {
    const direct = lookup(lw, mode);
    if (direct) return { text: direct.k, kind: "kamus" };

    // reduplikasi: anak-anak -> bocah-bocah
    if (lw.includes("-")) {
      const parts = lw.split("-");
      const res = parts.map((p) => translateWord(p, mode));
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
        const f = lookupFrasa(phrase, mode);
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

      // 2. Aturan konteks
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

      // 3. Kata biasa
      const r = translateWord(lw, mode);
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
    return out;
  }

  function translateText(text, opts) {
    return translate(text, opts).map((p) => p.text).join("");
  }

  const api = { translate, translateText, setCustom, nasal, addNa, addI, addE, analyze, tokenize };
  if (isNode) module.exports = api;
  else root.NgapakEngine = api;
})(typeof window !== "undefined" ? window : globalThis);
