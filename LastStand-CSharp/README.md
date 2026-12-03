# LAST STAND — Battle Royale System (C#)

Sistem inti Battle Royale modular untuk game **LAST STAND** yang ditulis dalam bahasa **C# 12 (.NET 8)** dan terintegrasi ke runtime **Godot 4.3 (.NET)** untuk target **Android (APK)** dan **PC (Windows/Linux)**.

## Fitur Sistem Battle Royale

1. **Sistem Pertandingan (`MatchSystem.cs`)**
   - Kapasitas arena hingga maksimal **50 pemain** dalam satu pertandingan.
   - Fase persiapan singkat sebelum seluruh pemain masuk ke fase pesawat.
   - Penghitungan jumlah pemain yang masih bertahan (*Alive Counter*) secara real-time.
2. **Sistem Pesawat (`AirplaneSystem.cs`)**
   - Jalur penerbangan melintasi arena; seluruh 50 pemain memulai pertandingan di dalam pesawat.
   - Pemain bebas memilih waktu untuk melompat selama melintasi koridor drop (dengan auto-eject di ujung rute).
3. **Sistem Parasut (`ParachuteSystem.cs` & `ParachuteAnimator.cs`)**
   - Transisi terjun bebas (*FreefallTuck*), buka parasut (*DeployingCanopy*), meluncur (*GlidingOpen*), hingga mendarat (*LandingFlare* -> *Detached*).
   - Kendali arah pergerakan saat turun (Keyboard WASD/Arrow untuk PC & Touch Joystick untuk Android).
   - Parasut otomatis selesai digunakan dan dilepas ketika pemain menyentuh tanah (`Altitude == 0`).
4. **Sistem Zona Aman (`SafeZoneSystem.cs` & `SafeZoneVisuals.cs`)**
   - Zona aman berbentuk lingkaran yang menyusut bertahap dalam 5 fase.
   - Peringatan otomatis sebelum zona mulai mengecil.
   - Batas lingkaran zona saat ini dan target zona berikutnya ditampilkan pada **Map** dan **Minimap**.
   - Pemain di luar zona aman menerima damage progresif hingga tersingkir jika tidak segera masuk.
5. **Sistem Pemenang (`WinnerSystem.cs`)**
   - Memantau jumlah survivor hingga tersisa tepat 1 pemain.
   - Mengakhiri pertandingan secara otomatis dan menampilkan pengumuman **`LAST STAND WINNER`** beserta hasil pertandingan.

## Struktur Folder Project

```text
LastStand-CSharp/
├── .github/workflows/android-apk.yml   # GitHub Actions CI build Android APK otomatis
├── .gitignore
├── LastStand.sln                       # Visual Studio / Rider / dotnet solution
├── README.md
├── src/
│   ├── LastStand.Core/                 # Library C# murni & modular (engine-agnostic)
│   │   ├── Config/BattleRoyaleConfig.cs
│   │   ├── Models/
│   │   ├── Systems/
│   │   └── BattleRoyaleGameController.cs
│   └── LastStand.Game/                 # Project Godot 4.3 .NET (PC & Android)
│       ├── project.godot
│       ├── export_presets.cfg
│       ├── Scenes/MainArena.tscn
│       └── Scripts/
└── tests/
    └── LastStand.Tests/                # Unit test xUnit untuk 5 sistem utama
```

## Prasyarat Instalasi

- **.NET 8 SDK** (`8.0.x`)
- **Godot Engine 4.3 (.NET / Mono)** + **Export Templates 4.3.stable.mono**
- Untuk build Android lokal: **OpenJDK 17** & **Android SDK (API 34, Build-Tools 34.0.0)**

## Menjalankan & Build Lokal

### 1. Build & Test Core C# (CLI)
```bash
cd LastStand-CSharp
dotnet restore LastStand.sln
dotnet test tests/LastStand.Tests/LastStand.Tests.csproj --configuration Release
```

### 2. Membuka di Godot 4.3 (.NET)
1. Buka **Godot 4.3 (.NET)**.
2. Klik **Import**, lalu pilih `LastStand-CSharp/src/LastStand.Game/project.godot`.
3. Tekan **F5** (Play) untuk menjalankan scene `MainArena.tscn` di PC.

### 3. Build Android APK Lokal
```bash
godot --headless --path src/LastStand.Game --export-debug "Android" ../../build/android/LastStand-BattleRoyale.apk
```

## GitHub Actions (Build APK Otomatis)

Workflow `.github/workflows/android-apk.yml` berjalan otomatis setiap kali ada `push` atau `pull_request` ke branch `main`/`master` (atau melalui tab **Actions -> Run workflow**):
1. Menjalankan `dotnet test` pada seluruh sistem Battle Royale C#.
2. Menyiapkan OpenJDK 17, Android SDK 34, dan Godot 4.3 Mono Export Templates.
3. Mengekspor APK (`LastStand-BattleRoyale.apk`) dan menyimpannya sebagai **GitHub Actions Artifact** bernama `LastStand-BattleRoyale-Android-APK`.
