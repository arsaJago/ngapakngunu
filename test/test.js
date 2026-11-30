// Jalankan: node test/test.js
const E = require("../js/engine.js");

const cases = [
  ["Aku lapar sekali.", "Nyong kencot banget."],
  ["Aku makan dulu ya.", "Nyong mangan disit iya."],
  ["Kamu mau ke mana?", "Ko arep maring ngendi?"],
  ["Tidak apa-apa, aku sudah makan.", "Ora papa, nyong wis mangan."],
  ["Rumahnya sangat jauh dari sini.", "Umahe adoh banget sekang kene."],
  ["Tolong masukkan bukunya ke dalam tas.", "Tulung lebokna bukune maring njero tas."],
  ["Ibu sedang memasak nasi di dapur.", "Biyung lagi masak sega nang pawon."],
  ["Adikku dimarahi bapak karena nakal.", null],
  ["Aku baru datang dari Purwokerto.", "Nyong tembe teka sekang Purwokerto."],
  ["Bajunya baru.", "Klambine anyar."],
  ["Kamu bisa makan lagi?", "Ko teyeng mangan maning?"],
  ["Aku lagi makan.", "Nyong lagi mangan."],
  ["Mereka sedang bermain di sawah.", "Deweke kabeh lagi dolanan nang sawah."],
  ["Bagaimana kabarmu?", "Kepriwe kabarmu?"],
  ["Terima kasih banyak.", "Suwun banget."],
  ["Kalau hujan, aku tidak mau pergi.", "Angger udan, nyong ora gelem lunga."],
  ["Dia membeli sepeda baru kemarin.", null],
  ["Jangan lupa membawa payung.", "Aja lali nggawa payung."],
  ["Makanannya enak sekali.", "Panganane enak banget."],
  ["Siapa yang mengambil uangku?", "Sapa sing njukut duwitku?"],
  ["Anak-anak sedang tidur.", "Bocah-bocah lagi turu."],
  ["Aku tidak tahu.", "Nyong ora ngerti."],
  ["Kemarin aku melihat ular di kebun.", null],
  ["Tolong bersihkan kamarmu.", null],
  ["Kamu sudah makan belum?", "Ko wis mangan durung?"],
];

let pass = 0;
for (const [src, want] of cases) {
  const got = E.translateText(src, { mode: "santai" });
  const ok = want == null || got === want;
  if (ok) pass++;
  console.log((want == null ? "  ~ " : ok ? "  ✓ " : "  ✗ ") + src + "\n      → " + got + (ok || want == null ? "" : "\n      ≠ " + want));
}
console.log(`\n${pass}/${cases.length} cocok`);

const jawa = [
  ["Aku ngelih banget, arep mangan sego disik.", "Nyong kencot banget, arep mangan sega disit."],
  ["Kowe arep menyang endi?", "Ko arep maring ngendi?"],
  ["Omahe adoh seko kene.", "Umahe adoh sekang kene."],
  ["Tulung jupukke bukuku neng meja.", "Tulung jukutna bukuku nang meja."],
  ["Aku ora iso teko mengko bengi.", "Nyong ora teyeng teka mengko bengi."],
  ["Sampeyan sampun dhahar?", "Ko wis mangan?"],
  ["Kula badhe tindak dhateng peken.", "Nyong arep lunga maring pasar."],
  ["Ojo lali nggowo payung, mengko udan.", "Aja lali nggawa payung, mengko udan."],
  // Ngapak utara (Tegal, Brebes) -> Banyumasan
  ["Koen pan maring endi?", "Ko arep maring ngendi?"],
  ["Jasak lagi madang, jok neng pawon.", "Bapak lagi mangan, biyung nang pawon."],
  ["Pan mbelih, isun belih ngerti.", "Embuh lah, nyong ora ngerti."],
];
console.log("\nInput Jawa:");
let pj = 0;
for (const [src, want] of jawa) {
  const r = E.translate(src);
  const got = r.map((p) => p.text).join("");
  const ok = got === want && r.lang === "jw";
  if (ok) pj++;
  console.log((ok ? "  ✓ " : "  ✗ ") + src + "\n      → " + got + " [" + r.lang + "]" + (ok ? "" : "\n      ≠ " + want));
}
console.log(`\n${pj}/${jawa.length} cocok (Jawa)`);
if (pass < cases.length || pj < jawa.length) process.exitCode = 1;

console.log("\nMode sopan:");
["Kamu mau ke mana?", "Terima kasih, aku sudah makan.", "Rumahmu di mana?"].forEach((s) =>
  console.log("  " + s + " → " + E.translateText(s, { mode: "sopan" }))
);
