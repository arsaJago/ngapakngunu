# Ngapakin — Translate Indonesia → Ngapak (Banyumasan)

Website penerjemah kalimat bahasa Indonesia ke basa Ngapak. Tanpa AI dan tanpa server: semuanya jalan di browser memakai kamus + aturan.

## Cara pakai
Buka `index.html` langsung di browser (klik dua kali). Selesai.

## Struktur
```
index.html        halaman utama (tab Terjemah, Kamus, Cara kerja)
css/style.css     tampilan
js/kamus.js       kamus kata + frasa (edit di sini untuk menambah kosakata permanen)
js/engine.js      mesin penerjemah (frasa, imbuhan, aturan konteks)
js/app.js         logika UI, kata tambahan (localStorage), ekspor/impor JSON
test/test.js      kalimat uji → jalankan: node test/test.js
```

## Cara kerja engine
1. **Frasa terpanjang dulu**: "tidak apa-apa" → ora papa, "ke mana" → maring ngendi.
2. **Aturan konteks**: "sangat X" / "X sekali" → X banget; "lagi" di akhir klausa → maning;
   "baru" + kata kerja → tembe, selain itu → anyar.
3. **Bongkar imbuhan Indonesia → pasang imbuhan Ngapak**:
   - me-…-kan → N-…-na (memasukkan → nglebokna)
   - di-…-kan → di-…-na (dikembalikan → dibalekna)
   - me-…-i → N-…-i, di- → di-, ber- → bentuk dasar, ke-…-an → ke-…-en
   - -nya → -e/-ne (bukunya → bukune), -ku, -mu
4. **Mode santai/sopan**: nyong/ko ↔ kula/rika, suwun ↔ matur nuwun.

## Menambah kosakata
- Cepat: tab **Kamus → Tambah kata** (tersimpan di browser, bisa diekspor .json).
- Permanen: tambahkan ke `js/kamus.js`. Untuk kata kerja yang imbuhannya tidak teratur pakai
  bentuk objek, contoh: `"masuk": { k: "mlebu", act: "mlebu", tr: "lebok" }`
  (k = bentuk dasar, act = bentuk aktif me-, tr = akar untuk di-/-kan/-i).

## Rujukan
- Kamus Bahasa Banyumasan (Ngapak) — curcol.co
- Tips bicara bahasa Jawa Banyumasan — Terminal Mojok
- Komparasi morfologi Bahasa Jawa Banyumasan dan Bahasa Indonesia — jurnal UKI
