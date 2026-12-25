# Duck Hunt — Retro & Claymation Browser Game

Game **Duck Hunt** berbasis HTML5 Canvas & Web Audio API yang berjalan langsung di browser tanpa dependensi eksternal.

## Fitur Utama
- **2 Gaya Visual (Live Toggle `V`):**
  - **Retro Pixel** (256×240 bergaya NES klasik + efek CRT scanline)
  - **Claymation** (768×720 bergaya animasi plastisin stop-motion + audio stereo foley & reverb)
- **4 Suasana & Background Tiap Ronde:** Pagi Cerah → Sore Senja → Malam Hari (kunang-kunang) → Musim Salju (hujan salju).
- **3 Pilihan Senjata (`1` / `2` / `3`):**
  - **Zapper** (3 peluru, seimbang)
  - **Shotgun** (2 peluru, sebaran lebar & bisa kena beberapa bebek sekaligus)
  - **Rapid** (5 peluru, presisi tinggi, +25% bonus poin)
- **3 Mode Jumlah Bebek:** `GAME A` (1 Bebek), `GAME B` (2 Bebek), `GAME C` (3 Bebek).
- **5 Jenis Bebek:** Hijau (500), Merah (1000), Biru (1500), Emas/Golden (3000), dan Baja/Armored (2500, 2 HP dengan helm baja).

## Cara Menjalankan Lokal
Buka langsung `index.html` di browser, atau jalankan server lokal:

```bash
python -m http.server 8765
```

Lalu buka `http://localhost:8765`.
