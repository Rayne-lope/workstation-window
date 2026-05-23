# Workstation Beads Kanban — Windows Client (Electron)

Aplikasi desktop **Beads Kanban** berbasis **Electron + React + Tailwind CSS** yang dirancang khusus sebagai visualizer dan controller lokal untuk sistem issue tracker **Beads (`bd`)** pada sistem operasi Windows.

Aplikasi ini mengadopsi bahasa desain **Craftboard Style Guide** (dark productivity theme dengan aksen hangat emas/gold, tampilan ringkas padat, serta performa super responsif).

---

## 🎨 Tampilan & Estetika (Craftboard Theme)
*   **Warna Dominan**: Hitam arang (`#0F0F0F`) & abu gelap (`#111111`).
*   **Warna Aksen**: Gold hangat (`#ECC864`) untuk aksi utama, status aktif, dan indikator progres.
*   **Visual Pattern**: Background grid titik-titik (*dot pattern*) diagonal yang minimalis dan tidak mengganggu fokus.
*   **Sistem Grid**: Menampilkan 5 kolom Kanban fungsional: **Backlog**, **Ready** (secara dependensi siap dikerjakan), **In Progress**, **Blocked** (terhambat dependensi lain), dan **Done**.

---

## 🚀 Panduan Setup & Instalasi (Windows)

Ikuti langkah-langkah di bawah ini untuk menyiapkan lingkungan kerja (*environment*) dan menjalankan aplikasi di komputer Windows Anda.

### Langkah 1: Install Prasyarat (Prerequisites)

Sebelum menjalankan aplikasi, pastikan *tools* berikut telah terinstall di sistem Windows Anda:

1.  **Node.js (versi 18 atau lebih baru)**:
    *   Unduh installer `.msi` dari [website resmi Node.js](https://nodejs.org/).
    *   Jalankan installer dan ikuti petunjuk hingga selesai.
    *   Verifikasi instalasi lewat Command Prompt atau PowerShell:
        ```cmd
        node -v
        npm -v
        ```

2.  **Git**:
    *   Unduh installer dari [Git for Windows](https://gitforwindows.org/).
    *   Gunakan pengaturan standar (*default*) saat instalasi.
    *   Verifikasi:
        ```cmd
        git --version
        ```

3.  **Dolt DB (Database Engine lokal untuk Beads)**:
    *   Beads menggunakan Dolt sebagai database lokal. Dolt harus terinstall di Windows.
    *   Buka PowerShell sebagai Administrator dan jalankan command berikut:
        ```powershell
        msiexec /i https://github.com/dolthub/dolt/releases/latest/download/dolt-windows-amd64.msi
        ```
    *   Atau install menggunakan Windows Package Manager (`winget`):
        ```cmd
        winget install dolt
        ```
    *   Verifikasi:
        ```cmd
        dolt version
        ```

4.  **Beads CLI (`bd`)**:
    *   Pastikan binary/executable `bd` (atau `bd.exe` untuk Windows) sudah dimasukkan ke dalam **System Environment Variables Path** Anda agar bisa diakses secara global oleh Electron.
    *   Verifikasi:
        ```cmd
        bd --version
        ```

---

### Langkah 2: Setup Proyek

1.  **Clone / Download Repository**:
    Buka Command Prompt atau PowerShell di folder tempat Anda bekerja, lalu clone repository ini:
    ```cmd
    git clone https://github.com/Rayne-lope/workstation-window.git
    cd workstation-window
    ```

2.  **Install NPM Dependencies**:
    Jalankan perintah berikut untuk menginstall Electron, React, Vite, Tailwind CSS, dan paket pendukung lainnya:
    ```cmd
    npm install
    ```

---

### Langkah 3: Menjalankan Aplikasi di Mode Development

Untuk menjalankan aplikasi dalam mode pengembangan (*live reload* dengan Vite):

```cmd
npm run dev
```

*Aplikasi Electron akan otomatis terbuka. Jika Anda mengubah kode di dalam React (`src/renderer/*`), tampilan aplikasi akan langsung ter-update secara instan tanpa perlu merestart Electron.*

---

### Langkah 4: Membangun Aplikasi Siap Pakai (.exe)

Jika aplikasi sudah stabil dan Anda ingin membuat file installer `.exe` mandiri yang bisa dibagikan atau di-install secara lokal di Windows:

```cmd
npm run build
```

*Hasil kompilasi akhir (executable installer) akan disimpan di dalam folder `dist/` dalam format `.exe` (misalnya: `Workstation Beads Kanban Setup 1.0.0.exe`).*

---

## 🛠️ Detail Arsitektur File

*   `src/main.js`: Main process Electron. Mengatur window, memicu dialog Windows untuk memilih folder proyek, memvalidasi dependensi sistem, dan membungkus eksekusi perintah shell `bd` CLI dengan sistem pengaman timeout 15 detik.
*   `src/preload.js`: Jembatan komunikasi aman (IPC) antara sistem operasi (Node.js) dan UI browser (React).
*   `src/renderer/App.jsx`: Komponen utama UI React. Mengatur tata letak Kanban Board, bilah status sistem di sidebar kiri, laci detail kanan (*detail drawer*), dan terminal logging di bagian bawah.
*   `src/renderer/index.css`: Penyiapan style global Tailwind, kustomisasi scrollbar gelap premium, dan render pattern latar belakang.
*   `vite.config.js` & `tailwind.config.js`: Pengaturan asset bundler dan token visual agar mematuhi spesifikasi desain Craftboard.

---

## 💡 Panduan Penggunaan dalam Proyek

1.  **Buka Folder Proyek**: Klik tombol **Open Project Folder** di kanan atas, lalu pilih root folder proyek Anda (yang berisi folder `.beads/` dan `.git/`).
2.  **Periksa Status Sistem**: Perhatikan panel kiri (Sidebar). Aplikasi akan menunjukkan apakah Git, folder database `.beads`, dan CLI `bd` sudah aktif dan terintegrasi dengan baik.
3.  **Kelola Issue secara Visual**:
    *   Klik kartu issue untuk melihat isi lengkap spesifikasi di bilah samping kanan (*Detail Drawer*).
    *   Klik **Claim Issue** untuk menetapkan diri Anda sebagai pelaksana tugas (menjalankan `bd update <id> --claim`).
    *   Salin instruksi kerja AI menggunakan tombol **Copy Agent Work Prompt** untuk diserahkan ke asisten AI seperti Claude/Codex.
    *   Klik **Mark Issue Done** untuk menyelesaikan tugas dengan mengisi alasan (menjalankan `bd close <id> --reason "..."`).
4.  **Pantau Perintah Shell**: Setiap pemanggilan CLI `bd` di belakang layar akan terekam di bagian bawah halaman (*Shell Exec Log History*) lengkap dengan durasi waktu proses (milidetik) dan error log jika eksekusi gagal.
