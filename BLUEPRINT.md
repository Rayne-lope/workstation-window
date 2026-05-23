# Blueprints & Architectural Guide: Beads Kanban for Windows (Electron)

Dokumen ini berisi panduan teknis lengkap, spesifikasi fitur, *data flow*, dan *boilerplate code* untuk porting aplikasi **Beads Kanban (Workstation)** dari native macOS (SwiftUI) ke **Windows** menggunakan **Electron + React + Tailwind CSS**.

Aplikasi ini menggunakan **Beads CLI (`bd`)** dan database local-first **Dolt DB** sebagai *source of truth* data issue tracker.

---

## 1. Arsitektur Teknis & Flow Data

Aplikasi Electron memiliki arsitektur terpisah antara **Main Process** (berjalan di Node.js, punya akses OS) dan **Renderer Process** (UI berbasis Web/React). Komunikasi dilakukan secara aman menggunakan IPC (Inter-Process Communication).

```text
+-------------------------------------------------------------+
|                     RENDERER PROCESS (UI)                   |
|  - React + Tailwind CSS (Craftboard Premium Dark Theme)     |
|  - Mengambil State, Render Kanban Board & Detail Drawer     |
+-------------------------------------------------------------+
                              |
                     IPC Bridge (preload.js)
                              |
+-------------------------------------------------------------+
|                      MAIN PROCESS (Node.js)                 |
|  - Mengelola Windows (BrowserWindow)                        |
|  - Membuka Folder Picker (dialog.showOpenDialog)            |
|  - Menjalankan CLI `bd` via child_process.spawn (Shell)      |
+-------------------------------------------------------------+
                              |
                        CLI Execution
                              |
+-------------------------------------------------------------+
|                       SYSTEM / LOCAL DB                     |
|  - Executable `bd.exe` (Beads CLI)                          |
|  - Dolt Database Lokal (.beads/ & .git/ di root project)    |
+-------------------------------------------------------------+
```

### Flow Utama: Validasi Workspace & Load Data
1. User memilih folder project menggunakan **Folder Picker** di UI.
2. Renderer mengirim path folder ke Main via IPC `select-workspace`.
3. Main melakukan validasi lingkungan di folder tersebut:
   * Memeriksa keberadaan folder `.git`
   * Memeriksa keberadaan folder `.beads`
   * Memeriksa apakah executable `bd` terinstall di *system PATH* Windows.
4. Jika valid, Main menjalankan `bd list --json` dan `bd ready --json` menggunakan working directory dari folder terpilih.
5. Output JSON diparse dan dikirim kembali ke Renderer untuk di-render ke kolom Kanban yang sesuai.

---

## 2. Fitur Utama yang Harus Ada (Scope MVP)

1. **Workspace Detector & Environment Validator**
   * Membuka folder proyek lokal di Windows.
   * Validasi keberadaan Git, `.beads`, dan executable `bd`.
   * Memberikan feedback jika ada yang kurang (misal: "Beads not initialized, run `bd init`").

2. **Interactive Kanban Board**
   * **5 Kolom Kanban Utama**:
     * **Backlog**: Issue berstatus open, belum diklaim, tidak ada di daftar `ready`.
     * **Ready**: Issue yang secara dependensi siap dikerjakan (dideteksi dari output `bd ready --json`).
     * **In Progress**: Issue yang sedang dikerjakan (diklaim oleh user).
     * **Blocked**: Issue yang terhambat karena memiliki dependency belum selesai (berstatus blocked).
     * **Done**: Issue yang sudah selesai dan ditutup (`status: closed`).
   * Menggunakan sorting berdasarkan priority (semakin rendah angka priority, semakin mendesak, default P2) lalu tanggal update.

3. **Detail Drawer & Command Operations**
   * Klik card untuk membuka slide-out panel (drawer) dari kanan.
   * Menampilkan: Judul, detail deskripsi (Markdown), priority chip, issue type, assignee, dan log aktivitas.
   * **Mutasi Issue** (Dicuatkan ke CLI):
     * **Claim Issue**: Menjalankan `bd update <id> --claim` untuk memindahkan ke *In Progress*.
     * **Close Issue**: Membuka modal konfirmasi dengan form input wajib alasan (*reason*), lalu jalankan `bd close <id> --reason "..."`.
     * **Reopen Issue**: Mengembalikan issue yang ditutup ke status aktif via `bd reopen <id>`.

4. **Copilot Helper (AI Agent Integration)**
   * Tombol cepat untuk meng-copy prompt konteks kerja untuk Claude Code atau Codex.
   * Prompt digenerate secara otomatis berdasarkan metadata issue saat ini untuk memudahkan AI agent bekerja di worktree lokal.

5. **Recurring Task Sidecar Handler**
   * Beads mendukung *recurring task* melalui file sidecar JSON di `.beads/recurring/<issue-id>.json`.
   * Jika file sidecar terdeteksi dan `"isRecurring": true`:
     * Card diberi badge khusus dan info cadence (misal: "Every 30 days").
     * Tombol "Mark Run Complete" muncul (bukan "Close"). Jika diklik, data history run ditambahkan ke JSON lokal, status dikembalikan ke open (kembali ke *Ready*).

6. **Shell Execution Log (Debug Panel)**
   * Developer panel di bagian bawah untuk melihat riwayat command CLI yang dieksekusi, durasi eksekusi, exit code, stdout, dan stderr untuk memudahkan debugging jika ada error Dolt DB atau CLI.

---

## 3. Aturan Desain (Craftboard Theme)

UI harus terasa sangat premium, tenang, minimalis, dan berfokus pada informasi padat (*information-dense*). Berikut adalah palet warna utama dari **Craftboard Style Guide** yang harus diimplementasikan dengan Tailwind CSS:

*   **Background Utama**: `#0F0F0F` (gelap arang pekat)
*   **Surface (Sidebar/Header)**: `#111111`
*   **Containers/Cards**: `#141414`
*   **Input Fields**: `#151515`
*   **Borders**: `#1E1E1E` (default), `#1A1A1A` (divider tipis), `#2A2A2A` (hover)
*   **Accent/Primary Action**: `#ECC864` (Warm Gold)
*   **Text Primary**: `#F0ECE4` (putih gading lembut)
*   **Text Secondary**: `#888888` (abu-abu sedang)
*   **Text Muted**: `#555555` (metadata & deskripsi pendek)

---

## 4. Struktur File Boilerplate (Template)

Di dalam folder `workstation-window/` ini, kami telah membuat beberapa file boilerplate mentah berkualitas tinggi yang siap digunakan:

1.  [package.json](file:///Users/apple/Programming/Projects/Personal/workstation-window/package.json): Berisi konfigurasi package, script run & build, serta dependency utama (Electron, React, Tailwind, Lucide Icons).
2.  [src/main.js](file:///Users/apple/Programming/Projects/Personal/workstation-window/src/main.js): Kode Main Process Electron lengkap dengan sistem pemanggilan CLI `bd` yang aman, timeout, cancellation, dan logs debugging.
3.  [src/preload.js](file:///Users/apple/Programming/Projects/Personal/workstation-window/src/preload.js): Preload script menggunakan `contextBridge` untuk ekspos API shell yang aman ke React.
4.  [tailwind.config.js](file:///Users/apple/Programming/Projects/Personal/workstation-window/tailwind.config.js): Konfigurasi utility Tailwind lengkap dengan Craftboard brand color tokens dan font.
5.  [src/renderer/index.css](file:///Users/apple/Programming/Projects/Personal/workstation-window/src/renderer/index.css): Template CSS global, termasuk styling scrollbar gelap premium dan background dot-pattern khas.
6.  [src/renderer/App.jsx](file:///Users/apple/Programming/Projects/Personal/workstation-window/src/renderer/App.jsx): Komponen utama React Mockup yang mendemonstrasikan layout layout board, drawer detail kanan, debug console, dan penanganan status issue.

---

## 5. Cara Memulai Pengembangan

1.  Masuk ke direktori `workstation-window`:
    ```bash
    cd workstation-window
    ```
2.  Install dependencies:
    ```bash
    npm install
    ```
3.  Jalankan aplikasi dalam mode development:
    ```bash
    npm run dev
    ```
4.  Untuk build installer Windows (`.exe`):
    ```bash
    npm run build
    ```
