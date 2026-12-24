# CBT SUMATIF SD

**Sistem Penilaian Digital Sekolah Dasar** berbasis web menggunakan **React + TypeScript + Vite + Tailwind CSS** dengan database **Google Spreadsheet** melalui **Google Apps Script Web App URL**.

Aplikasi ini tidak memerlukan Firebase maupun akun Google bagi siswa. Seluruh transaksi data dirutekan secara aman melalui server proxy (`/api/sheets`) sehingga URL Google Apps Script dan secret bersama tidak pernah terekspos ke browser siswa.

---

## Fitur Utama

- **3 Hak Akses (RBAC)**: Administrator, Guru, dan Siswa (tanpa pendaftaran mandiri untuk siswa).
- **Dashboard Admin**: Statistik siswa, guru, kelas, mapel, bank soal, ujian aktif, peserta berlangsung/selesai, serta grafik hasil & kehadiran.
- **Manajemen Data Siswa**: Tambah/edit/hapus, pencarian, filter kelas, pagination, validasi duplikat NIS, reset password, impor/ekspor/template Excel.
- **Manajemen Akun Guru & Data Master**: Profil & logo sekolah, tahun ajaran/semester, kelas 1A–6B, mata pelajaran, pengumuman, log audit, dan mode pemeliharaan.
- **Bank Soal (6 Tipe)**: Pilihan Ganda, Pilihan Ganda Kompleks, Benar/Salah, Menjodohkan, Isian Singkat, dan Uraian/Esai, lengkap dengan impor Excel dan isolasi kunci jawaban (`question_keys`).
- **Paket Ujian**: Snapshot soal terkunci (`exam_items`), jadwal, durasi, KKM, token ujian terpisah (`exam_secrets`), pengacakan soal, dan batas percobaan.
- **Ruang Ujian Siswa Ramah Anak**: 1 soal per halaman, tombol besar, timer server (`endsAt`), peringatan 5 menit & 1 menit, navigasi warna nomor soal, auto-save dengan retry & antrean offline sementara, serta pengumpulan otomatis saat waktu habis.
- **Monitoring Ujian**: Auto-refresh setiap 10 detik (jeda otomatis saat tab tidak aktif), tambah waktu (+10 menit), reset sesi dengan konfirmasi.
- **Koreksi Esai & Laporan**: Penilaian manual uraian, grafik distribusi nilai, publikasi nilai ke siswa, ekspor Excel, Cetak, dan PDF resmi.

---

## Cara Menghubungkan Google Spreadsheet yang Sudah Ada

### 1. Pasang Backend Google Apps Script (`Code.gs`)
1. Buka **Google Spreadsheet** yang sudah Anda miliki.
2. Klik menu **Extensions → Apps Script**.
3. Hapus seluruh isi editor bawaan, lalu salin dan tempel isi file **`google-apps-script/Code.gs`** (juga tersedia untuk disalin/diunduh langsung dari halaman Login aplikasi).
4. Klik **Save** (ikon disket / `Ctrl+S`).
5. *(Opsional)* Jika ingin menggunakan Spreadsheet berbeda dari yang terbuka, buka **Project Settings → Script Properties** lalu tambahkan `SPREADSHEET_ID`.
6. *(Opsional keamanan tambahan)* Tambahkan Script Property `SHARED_SECRET` dengan nilai acak yang sama dengan `GAS_SHARED_SECRET` di server aplikasi.

### 2. Buat Tab & Header Secara Aman (Non-Destruktif)
1. Pada toolbar editor Apps Script, pilih fungsi **`setupSheets`**.
2. Klik **Run** dan berikan izin akses (sekali saja).
3. Fungsi ini **hanya membuat tab yang belum ada** (`schools`, `classes`, `subjects`, `users`, `students`, `questions`, `question_keys`, `exams`, `exam_secrets`, `exam_items`, `exam_attempts`, `student_answers`, `exam_results`, `announcements`, `audit_logs`) tanpa menghapus atau menimpa tab/data lama Anda.

### 3. Deploy sebagai Web App
1. Klik **Deploy → New deployment**.
2. Pilih jenis **Web app**.
3. Atur:
   - **Execute as**: `Me` (akun Google Anda)
   - **Who has access**: `Anyone`
4. Klik **Deploy**, lalu salin **Web app URL** (berakhiran `/exec`).

### 4. Konfigurasi Environment Variable
Isi variabel berikut pada **Secrets** (AI Studio) atau **Environment Variables** (Vercel / `.env`):

```env
GAS_WEB_APP_URL="https://script.google.com/macros/s/XXXXXXXX/exec"
GAS_SHARED_SECRET="" # Opsional: samakan dengan SHARED_SECRET di Script Properties
```

### 5. Buat Akun Admin Pertama
1. Muat ulang aplikasi atau klik **Uji Ulang Koneksi** di halaman Login.
2. Saat tab `users` masih kosong, buka tab **Admin** lalu isi formulir **Buat Akun Admin Pertama**.
3. Setelah masuk sebagai Admin, Anda dapat memuat data contoh (**Muat Data Demo Sekolah** di Dashboard) atau langsung mengimpor data siswa & soal via Excel.
4. Untuk siswa demo, login menggunakan tab **Siswa** dengan NIS (misalnya `2026001`) dan password awal `siswa123`.

---

## Arsitektur Keamanan & Performa Massal

- **Proxy Server-Side (`/api/sheets`)**: Memvalidasi host tujuan (hanya `script.google.com` dan `script.googleusercontent.com`) untuk mencegah SSRF serta menyisipkan `GAS_SHARED_SECRET` di sisi server.
- **Token Sesi In-Memory**: Token HMAC-SHA256 (berlaku 12 jam) disimpan hanya di memori JavaScript — tidak disimpan di `localStorage`/`sessionStorage`.
- **Hash Password Ter-Salt**: Password Admin, Guru, dan Siswa di-hash dengan SHA-256 + salt acak di Apps Script menggunakan perbandingan konstan (`timingSafeEq_`).
- **Isolasi Rahasia**: Kunci jawaban (`question_keys`), token ujian (`exam_secrets`), serta `passwordHash`/`passwordSalt` tidak pernah dikirim ke browser siswa.
- **Konkurensi (`LockService` & `CacheService`)**: Seluruh operasi tulis dilindungi `LockService.getScriptLock()` (timeout 15 detik) dan pembacaan tabel referensi (`schools`, `classes`, `subjects`) di-cache dengan `CacheService`.

---

## Skrip Lokal

```bash
npm install
npm run dev      # Menjalankan server Express + Vite pada port 3000
npm run lint     # Memeriksa tipe TypeScript
npm run build    # Build frontend produksi ke folder dist/
```
