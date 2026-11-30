import type { LanguageCode } from '@shared/types'

export const TRANSLATIONS = {
  en: {
    appTagline: 'Everything in One Place.',
    localPrivateBadge: '100% Local & Private',
    nav: {
      home: 'Home',
      video: 'Video Converter',
      image: 'Image Converter',
      document: 'Document Converter',
      audio: 'Audio Converter',
      'extract-audio': 'Extract Audio',
      transcribe: 'Transcribe',
      history: 'History',
      settings: 'Settings'
    },
    navGroups: {
      workspace: 'Workspace',
      tools: 'Utilities',
      system: 'System'
    },
    home: {
      welcomeTitle: 'Welcome to OmniShift',
      welcomeSubtitle:
        'Convert media, process images, transform documents, extract audio, and transcribe speech — directly on your computer.',
      dropTitle: 'Drop any file here to get started',
      dropSubtitle:
        'OmniShift detects the file type automatically and routes you to the right local tool.',
      browseFiles: 'Browse Files',
      quickTools: 'Quick Access Tools',
      recentConversions: 'Recent Activity',
      viewAllHistory: 'View All History',
      noRecentTitle: 'No conversions yet',
      noRecentDesc: 'Drop a file above or pick a tool to run your first local task.',
      statsCompleted: 'Completed Tasks',
      statsSaved: 'Space Saved',
      statsEngines: 'Local Engines Ready',
      activityLast7Days: '7-Day Processing Overview',
      smartRoutePrompt: 'Detected file type — open in:',
      toolsDesc: {
        video: 'MP4, MOV, MKV, AVI, WebM • H.264 / H.265',
        image: 'HEIC, JPG, PNG, WEBP, AVIF • Resize & compress',
        document: 'Word, Excel, PowerPoint, PDF, CSV, TXT',
        audio: 'MP3, WAV, FLAC, AAC, M4A, OGG • Bitrate',
        'extract-audio': 'Pull & trim audio tracks from videos',
        transcribe: 'Local Whisper speech-to-text (ID & EN)'
      }
    },
    common: {
      dropzoneTitle: 'Drag & drop files here, or click to browse',
      dropzoneHint: 'Supports batch selection. Files stay completely on your PC.',
      addMoreFiles: 'Add Files',
      clearList: 'Clear List',
      selectedFiles: 'Selected Files',
      noFilesYet: 'No files queued yet.',
      outputDestination: 'Output Folder',
      sameAsSource: 'Same folder as source file',
      customFolder: 'Custom folder',
      chooseFolder: 'Choose Folder',
      openFolder: 'Open Folder',
      openFile: 'Open File',
      showInFolder: 'Show in Explorer',
      startConvert: 'Convert Now',
      startExtract: 'Extract Audio',
      startTranscribe: 'Transcribe Now',
      smartPresets: 'Smart Presets',
      processingQueue: 'Processing Queue',
      activeTasks: 'Active Tasks',
      cancel: 'Cancel',
      retry: 'Retry',
      remove: 'Remove',
      clearFinished: 'Clear Finished',
      status: {
        queued: 'Queued',
        processing: 'Processing',
        completed: 'Completed',
        failed: 'Failed',
        cancelled: 'Cancelled'
      },
      bytesSaved: 'saved'
    },
    video: {
      title: 'Video Converter',
      subtitle: 'Transcode, resize, and compress video files locally using FFmpeg.',
      format: 'Container Format',
      codec: 'Video Codec',
      resolution: 'Resolution',
      quality: 'Quality / Compression',
      audioTrack: 'Audio Track',
      presets: {
        balanced: 'Balanced MP4 (1080p)',
        compact: 'Compact Sharing (720p)',
        high: 'Archive Quality (H.265)',
        remux: 'Fast Remux (Copy Video)'
      }
    },
    image: {
      title: 'Image Converter',
      subtitle: 'Convert HEIC, JPG, PNG, WEBP, AVIF and optimize dimensions in batch.',
      format: 'Target Format',
      quality: 'Quality',
      resizeMode: 'Resize Mode',
      width: 'Width (px)',
      height: 'Height (px)',
      percentage: 'Scale (%)',
      keepAspect: 'Maintain aspect ratio',
      stripMeta: 'Strip EXIF metadata (privacy)',
      presets: {
        web: 'Web Optimized (WEBP 82%)',
        high: 'Sharp JPG (92%)',
        compact: 'Lightweight AVIF (75%)',
        transparent: 'Lossless PNG'
      }
    },
    document: {
      title: 'Document Converter',
      subtitle: 'Convert Office files, PDFs, spreadsheets, text, and images locally.',
      targetFormat: 'Convert To',
      officeReady: 'Office PDF Engine Ready',
      officeMissing: 'Office PDF Engine Not Detected',
      officeMsDetected: 'Microsoft Office (Hidden COM)',
      officeLoDetected: 'LibreOffice Headless',
      officeMissingHelp:
        'Word/Excel/PowerPoint → PDF needs Microsoft Office or free LibreOffice installed. PDF → Word, Excel → CSV/JSON, and Text/Images → PDF always work built-in.',
      pdfToWordNote:
        'Uses Microsoft Word / LibreOffice high-fidelity PDF Reflow when installed (preserves tables, images & layout), falling back to built-in text extraction if no Office app is found.'
    },
    audio: {
      title: 'Audio Converter',
      subtitle: 'Convert audio tracks between MP3, WAV, FLAC, AAC, M4A, and OGG.',
      format: 'Audio Format',
      bitrate: 'Bitrate',
      sampleRate: 'Sample Rate',
      channels: 'Channels',
      presets: {
        podcast: 'Voice / Podcast (MP3 128k)',
        music: 'High Quality MP3 (320k)',
        lossless: 'Studio Lossless (FLAC)',
        apple: 'Apple Friendly (M4A 256k)'
      }
    },
    extract: {
      title: 'Extract Audio',
      subtitle: 'Rip clean audio tracks from MP4, MOV, MKV, and other videos with optional trimming.',
      enableTrim: 'Trim specific time range',
      startTime: 'Start (mm:ss or sec)',
      endTime: 'End (blank = end of video)',
      durationLabel: 'Video Duration'
    },
    transcribe: {
      title: 'Audio & Video Transcription',
      subtitle: 'Local offline Whisper speech-to-text with timestamps and SRT/VTT/TXT export.',
      languageLabel: 'Spoken Language',
      languages: {
        auto: 'Auto-Detect',
        id: 'Indonesian (Bahasa Indonesia)',
        en: 'English'
      },
      modelSection: 'Local Whisper Models (Downloaded On-Demand)',
      modelNotice:
        'No transcription models were bundled in the installer to keep OmniShift lightweight. Download a model below only when you need offline transcription.',
      downloadModel: 'Download',
      cancelDownload: 'Cancel',
      deleteModel: 'Delete',
      ready: 'Ready',
      notDownloaded: 'Not downloaded',
      selectedModel: 'Selected Model',
      downloadFirstWarning: 'Download the selected Whisper model first before starting transcription.',
      autoExportLabel: 'Auto-export formats beside output folder',
      editorTitle: 'Transcript Preview & Editor',
      saveEdits: 'Save Edits',
      savedToast: 'Edits saved to history',
      exportAs: 'Export',
      noTranscriptSelected: 'Run a transcription or select a completed transcription job below to preview, edit, and export.'
    },
    history: {
      title: 'Conversion History',
      subtitle: 'Persistent SQLite log of all completed, failed, and cancelled tasks.',
      searchPlaceholder: 'Search filename or format...',
      allTools: 'All Tools',
      clearHistory: 'Clear History',
      emptyTitle: 'History is empty',
      emptyDesc: 'Your completed file conversions and transcriptions will appear here.',
      viewTranscript: 'Open Transcript'
    },
    settings: {
      title: 'Settings',
      subtitle: 'Configure language, default folders, performance concurrency, and local engines.',
      general: 'General & Appearance',
      language: 'Interface Language',
      outputSection: 'Output Behavior',
      defaultOutputMode: 'Default Output Location',
      customOutputDir: 'Custom Output Directory',
      conflictMode: 'If Output File Exists',
      conflictRename: 'Auto-rename (recommended)',
      conflictOverwrite: 'Overwrite existing file',
      performance: 'Performance & Queue',
      concurrency: 'Max Concurrent Jobs',
      engines: 'Local Processing Engines Status',
      recheckEngines: 'Re-detect Engines',
      libreOfficeOverride: 'Custom LibreOffice Path (soffice.exe)',
      preferMsOffice: 'Prefer Microsoft Office (hidden) over LibreOffice for PDF when installed',
      cloudSection: 'Optional Cloud Transcription (Future Integration)',
      cloudDesc:
        'OmniShift processes everything locally offline by default. You may configure an optional future cloud API provider here without changing your workflow.',
      cloudProvider: 'Cloud Provider',
      cloudApiKey: 'API Key (Stored Encrypted via Windows DPAPI)',
      saveApiKey: 'Save Key',
      keySaved: 'API key configured securely'
    },
    updates: {
      sectionTitle: 'Application Updates (GitHub Releases)',
      currentVersion: 'Current Version',
      repoLabel: 'Release Source',
      checkNow: 'Check for Updates',
      checking: 'Checking GitHub Releases...',
      upToDate: 'OmniShift is up to date.',
      available: 'New version available',
      downloading: 'Downloading update',
      downloaded: 'Update ready to install',
      downloadBtn: 'Download Update',
      restartInstallBtn: 'Restart & Install',
      badgeAvailable: 'Update',
      badgeReady: 'Install Update'
    }
  },
  id: {
    appTagline: 'Everything in One Place.',
    localPrivateBadge: '100% Lokal & Privat',
    nav: {
      home: 'Beranda',
      video: 'Konverter Video',
      image: 'Konverter Gambar',
      document: 'Konverter Dokumen',
      audio: 'Konverter Audio',
      'extract-audio': 'Ekstrak Audio',
      transcribe: 'Transkripsi',
      history: 'Riwayat',
      settings: 'Pengaturan'
    },
    navGroups: {
      workspace: 'Ruang Kerja',
      tools: 'Utilitas',
      system: 'Sistem'
    },
    home: {
      welcomeTitle: 'Selamat Datang di OmniShift',
      welcomeSubtitle:
        'Konversi video, olah gambar, ubah dokumen, ekstrak audio, dan transkripsi suara — langsung di laptop Anda tanpa internet.',
      dropTitle: 'Jatuhkan file apa saja di sini untuk mulai',
      dropSubtitle:
        'OmniShift otomatis mendeteksi jenis file dan mengarahkan Anda ke alat lokal yang tepat.',
      browseFiles: 'Pilih File',
      quickTools: 'Akses Cepat Alat',
      recentConversions: 'Aktivitas Terbaru',
      viewAllHistory: 'Lihat Semua Riwayat',
      noRecentTitle: 'Belum ada konversi',
      noRecentDesc: 'Jatuhkan file di atas atau pilih alat untuk menjalankan tugas pertama Anda.',
      statsCompleted: 'Tugas Selesai',
      statsSaved: 'Ruang Dihemat',
      statsEngines: 'Mesin Lokal Siap',
      activityLast7Days: 'Aktivitas 7 Hari Terakhir',
      smartRoutePrompt: 'Jenis file terdeteksi — buka di:',
      toolsDesc: {
        video: 'MP4, MOV, MKV, AVI, WebM • H.264 / H.265',
        image: 'HEIC, JPG, PNG, WEBP, AVIF • Ubah ukuran & kompres',
        document: 'Word, Excel, PowerPoint, PDF, CSV, TXT',
        audio: 'MP3, WAV, FLAC, AAC, M4A, OGG • Bitrate',
        'extract-audio': 'Ambil & potong audio dari file video',
        transcribe: 'Transkripsi suara lokal Whisper (ID & EN)'
      }
    },
    common: {
      dropzoneTitle: 'Seret & jatuhkan file ke sini, atau klik untuk memilih',
      dropzoneHint: 'Mendukung banyak file sekaligus (batch). File tetap aman di laptop Anda.',
      addMoreFiles: 'Tambah File',
      clearList: 'Bersihkan Daftar',
      selectedFiles: 'File Terpilih',
      noFilesYet: 'Belum ada file dipilih.',
      outputDestination: 'Folder Hasil',
      sameAsSource: 'Sama dengan folder file asli',
      customFolder: 'Folder khusus',
      chooseFolder: 'Pilih Folder',
      openFolder: 'Buka Folder',
      openFile: 'Buka File',
      showInFolder: 'Tampilkan di Explorer',
      startConvert: 'Konversi Sekarang',
      startExtract: 'Ekstrak Audio',
      startTranscribe: 'Mulai Transkripsi',
      smartPresets: 'Preset Pintar',
      processingQueue: 'Antrian Proses',
      activeTasks: 'Tugas Aktif',
      cancel: 'Batal',
      retry: 'Ulangi',
      remove: 'Hapus',
      clearFinished: 'Bersihkan Selesai',
      status: {
        queued: 'Menunggu',
        processing: 'Memproses',
        completed: 'Selesai',
        failed: 'Gagal',
        cancelled: 'Dibatalkan'
      },
      bytesSaved: 'dihemat'
    },
    video: {
      title: 'Konverter Video',
      subtitle: 'Ubah format, resolusi, dan kompres ukuran video secara lokal dengan FFmpeg.',
      format: 'Format Container',
      codec: 'Codec Video',
      resolution: 'Resolusi',
      quality: 'Kualitas / Kompresi',
      audioTrack: 'Trek Audio',
      presets: {
        balanced: 'MP4 Seimbang (1080p)',
        compact: 'Hemat Kuota / Share (720p)',
        high: 'Kualitas Arsip (H.265)',
        remux: 'Ganti Bungkus Cepat (Copy)'
      }
    },
    image: {
      title: 'Konverter Gambar',
      subtitle: 'Konversi HEIC, JPG, PNG, WEBP, AVIF serta ubah ukuran & kompres massal.',
      format: 'Format Tujuan',
      quality: 'Kualitas',
      resizeMode: 'Mode Ubah Ukuran',
      width: 'Lebar (px)',
      height: 'Tinggi (px)',
      percentage: 'Skala (%)',
      keepAspect: 'Pertahankan rasio aspek',
      stripMeta: 'Hapus metadata EXIF (privasi)',
      presets: {
        web: 'Optimal Web (WEBP 82%)',
        high: 'JPG Tajam (92%)',
        compact: 'Super Ringan AVIF (75%)',
        transparent: 'PNG Tanpa Kompresi Rusak'
      }
    },
    document: {
      title: 'Konverter Dokumen',
      subtitle: 'Ubah dokumen Office, PDF, spreadsheet, teks, dan gambar secara lokal.',
      targetFormat: 'Ubah Menjadi',
      officeReady: 'Mesin PDF Office Siap',
      officeMissing: 'Mesin PDF Office Belum Terdeteksi',
      officeMsDetected: 'Microsoft Office (Tersembunyi)',
      officeLoDetected: 'LibreOffice Headless',
      officeMissingHelp:
        'Word/Excel/PowerPoint → PDF membutuhkan Microsoft Office atau LibreOffice gratis. PDF → Word, Excel → CSV/JSON, dan Teks/Gambar → PDF langsung berjalan bawaan.',
      pdfToWordNote:
        'Otomatis memakai mesin PDF Reflow Microsoft Word / LibreOffice jika terpasang (tabel, gambar & tata letak tetap rapi), dan otomatis beralih ke ekstraksi teks bawaan jika tidak ada aplikasi Office.'
    },
    audio: {
      title: 'Konverter Audio',
      subtitle: 'Konversi file audio antar format MP3, WAV, FLAC, AAC, M4A, dan OGG.',
      format: 'Format Audio',
      bitrate: 'Bitrate',
      sampleRate: 'Sample Rate',
      channels: 'Channel',
      presets: {
        podcast: 'Suara / Podcast (MP3 128k)',
        music: 'MP3 Kualitas Tinggi (320k)',
        lossless: 'Studio Lossless (FLAC)',
        apple: 'Kompatibel Apple (M4A 256k)'
      }
    },
    extract: {
      title: 'Ekstrak Audio dari Video',
      subtitle: 'Ambil suara jernih dari file MP4, MOV, MKV dan lainnya dengan opsi potong durasi.',
      enableTrim: 'Potong rentang waktu tertentu',
      startTime: 'Mulai (mm:ss atau detik)',
      endTime: 'Selesai (kosong = hingga akhir)',
      durationLabel: 'Durasi Video'
    },
    transcribe: {
      title: 'Transkripsi Audio & Video',
      subtitle: 'Transkripsi lokal offline Whisper dengan timestamp serta ekspor TXT, SRT, dan VTT.',
      languageLabel: 'Bahasa Ucapan',
      languages: {
        auto: 'Deteksi Otomatis',
        id: 'Bahasa Indonesia',
        en: 'Bahasa Inggris (English)'
      },
      modelSection: 'Model Whisper Lokal (Diunduh Saat Dibutuhkan)',
      modelNotice:
        'Tidak ada model yang dipaksa terpasang saat instalasi agar aplikasi tetap ringan. Unduh model di bawah ini hanya saat Anda ingin memakai fitur transkripsi offline.',
      downloadModel: 'Unduh',
      cancelDownload: 'Batal',
      deleteModel: 'Hapus',
      ready: 'Siap',
      notDownloaded: 'Belum diunduh',
      selectedModel: 'Model Terpilih',
      downloadFirstWarning: 'Unduh model Whisper yang dipilih terlebih dahulu sebelum memulai transkripsi.',
      autoExportLabel: 'Simpan otomatis format hasil di folder tujuan',
      editorTitle: 'Pratinjau & Edit Hasil Transkrip',
      saveEdits: 'Simpan Perubahan',
      savedToast: 'Perubahan tersimpan ke riwayat',
      exportAs: 'Ekspor',
      noTranscriptSelected: 'Jalankan transkripsi atau pilih hasil transkripsi yang selesai di bawah untuk mengedit & mengekspor.'
    },
    history: {
      title: 'Riwayat Konversi',
      subtitle: 'Catatan lokal SQLite untuk semua tugas yang selesai, gagal, maupun dibatalkan.',
      searchPlaceholder: 'Cari nama file atau format...',
      allTools: 'Semua Alat',
      clearHistory: 'Hapus Semua Riwayat',
      emptyTitle: 'Riwayat masih kosong',
      emptyDesc: 'Semua hasil konversi dan transkripsi Anda akan tercatat di sini.',
      viewTranscript: 'Buka Transkrip'
    },
    settings: {
      title: 'Pengaturan',
      subtitle: 'Atur bahasa, folder penyimpanan default, batas antrian, dan diagnosa mesin.',
      general: 'Umum & Tampilan',
      language: 'Bahasa Antarmuka',
      outputSection: 'Lokasi Hasil Konversi',
      defaultOutputMode: 'Lokasi Folder Hasil Default',
      customOutputDir: 'Folder Tujuan Khusus',
      conflictMode: 'Jika File Tujuan Sudah Ada',
      conflictRename: 'Otomatis ubah nama (disarankan)',
      conflictOverwrite: 'Timpa file yang ada',
      performance: 'Performa & Antrian',
      concurrency: 'Maksimal Proses Bersamaan',
      engines: 'Status Mesin Pemrosesan Lokal',
      recheckEngines: 'Deteksi Ulang Mesin',
      libreOfficeOverride: 'Lokasi LibreOffice Khusus (soffice.exe)',
      preferMsOffice: 'Utamakan Microsoft Office (latar belakang) dibanding LibreOffice untuk PDF jika tersedia',
      cloudSection: 'Transkripsi Cloud Opsional (Integrasi Masa Depan)',
      cloudDesc:
        'OmniShift memproses semuanya secara lokal tanpa internet secara default. Anda dapat menyiapkan konfigurasi cloud opsional di sini di masa mendatang.',
      cloudProvider: 'Penyedia Cloud',
      cloudApiKey: 'Kunci API (Disimpan Terenkripsi via Windows DPAPI)',
      saveApiKey: 'Simpan Kunci',
      keySaved: 'Kunci API tersimpan aman'
    },
    updates: {
      sectionTitle: 'Pembaruan Aplikasi (GitHub Releases)',
      currentVersion: 'Versi Terpasang',
      repoLabel: 'Sumber Rilis',
      checkNow: 'Cek Pembaruan',
      checking: 'Memeriksa rilis di GitHub...',
      upToDate: 'OmniShift sudah menggunakan versi terbaru.',
      available: 'Versi baru tersedia',
      downloading: 'Mengunduh pembaruan',
      downloaded: 'Pembaruan siap dipasang',
      downloadBtn: 'Unduh Update',
      restartInstallBtn: 'Restart & Pasang',
      badgeAvailable: 'Update',
      badgeReady: 'Pasang Update'
    }
  }
} as const

export type TranslationDict = (typeof TRANSLATIONS)['en']

export function getTranslations(lang: LanguageCode) {
  return TRANSLATIONS[lang] ?? TRANSLATIONS.en
}

