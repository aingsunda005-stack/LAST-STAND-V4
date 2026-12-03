# LAST STAND — Map and Location System (Unity C#)

Implementasi sistem **Map, Wilayah, Bangunan, Loot, Mini Map, dan Penanda Lokasi** untuk game **LAST STAND** menggunakan **Unity 2022.3 LTS** dan **C#**, dioptimalkan untuk **Android** dan **PC**.

## Fitur Utama

1. **Sistem Map & 4 Wilayah (`MapWorldGenerator.cs`, `RegionData.cs`)**
   - **Kota**: Gedung bertingkat dengan interior, jalan raya aspal, deretan pertokoan, dan cover dinding.
   - **Desa**: Rumah pemukiman beratap miring, jalan desa tanah, dan halaman terbuka.
   - **Hutan**: Pepohonan lebat dengan `LODGroup` (3 level LOD) serta area padang terbuka.
   - **Pelabuhan**: Kapal kargo, gudang pelabuhan enterable, dermaga kayu, dan tumpukan kontainer.
2. **Sistem Bangunan (`BuildingStructure.cs`, `DoorController.cs`)**
   - Setiap bangunan memiliki struktur dinding ber-collider (`BoxCollider`), atap, lantai, interior (meja/rak/peti), dan bukaan pintu.
   - Pintu interaktif dapat dibuka/ditutup (`[E]` di PC atau tombol **Buka/Tutup Pintu** di Android) sehingga pemain bisa masuk untuk berlindung dan keluar dengan aman.
3. **Sistem Loot (`LootSpawner.cs`, `LootItem.cs`)**
   - Spawn loot otomatis di seluruh wilayah (baik di dalam interior bangunan maupun di area terbuka) sesuai bobot wilayah.
   - Pemain dapat mengambil loot dalam jangkauan (`[F]` atau tombol **Ambil Loot**).
   - Loot yang telah diambil dikunci secara atomik (`IsCollected`) dan dinonaktifkan sehingga tidak bisa diambil ulang oleh pemain lain.
4. **Sistem Mini Map (`MiniMapController.cs`)**
   - Menampilkan posisi pemain secara real-time, ikon arah menghadap pemain, serta simbol 4 wilayah (Kota, Desa, Hutan, Pelabuhan).
   - Mini Map mengikuti posisi dan rotasi arah pemain dengan update ringan tanpa `RenderTexture` kamera kedua (optimal untuk Android).
5. **Sistem Penanda Lokasi / Pin (`LocationPinSystem.cs`, `FullMapController.cs`)**
   - Pemain dapat membuka Peta Penuh (`[M]` atau klik Mini Map), memasang penanda di koordinat mana saja, melihat koordinat dunia nyata `(X, Z)` dalam meter, melihat penanda pada Mini Map + beacon 3D di dunia, serta menghapus penanda.
6. **Optimasi Performa Android & PC (`PerformanceOptimizer.cs`)**
   - `LODGroup` otomatis pada objek pohon, bangunan, kontainer, dan kapal.
   - `Camera.layerCullDistances` (render distance culling per layer untuk props & loot).
   - GPU Instancing (`enableInstancing = true`) dan distance activation untuk objek loot.

## Struktur Folder Unity

```text
LastStand-Unity/
├── .github/workflows/unity-android-apk.yml   # CI Build APK Otomatis
├── .gitignore                                # Gitignore khusus Unity
├── README.md
├── Assets/
│   ├── Scenes/LastStandMap.unity             # Scene utama siap dibuka di Unity
│   └── Scripts/
│       ├── LastStand.MapLocation.asmdef
│       ├── Core/                             # RegionType, MapCoordinateUtility, PerformanceOptimizer
│       ├── World/                            # MapWorldGenerator, BuildingStructure, DoorController
│       ├── Loot/                             # LootSpawner, LootItem, PlayerLootCollector
│       ├── UI/                               # MiniMapController, FullMapController, LocationPinSystem, MapHudController
│       ├── Player/                           # PlayerMapMovementController (PC + Android Touch)
│       └── Editor/                           # AndroidBuildCommand.cs (CLI APK builder)
├── Packages/manifest.json
└── ProjectSettings/
```

## Cara Membuka & Build di Unity

1. Buka **Unity Hub** -> **Add** -> pilih folder `LastStand-Unity/`.
2. Pastikan modul **Unity 2022.3.40f1** dan **Android Build Support (SDK, NDK, OpenJDK)** terpasang.
3. Buka scene `Assets/Scenes/LastStandMap.unity` lalu tekan **Play** untuk menguji langsung di Editor.
4. Untuk build APK manual: **File -> Build Settings -> Android -> Switch Platform -> Build**.

## GitHub Actions Setup (Build APK Otomatis)

Workflow `.github/workflows/unity-android-apk.yml` menggunakan `game-ci/unity-builder@v4` dengan **Unity Android Build Support**:
1. Di repository GitHub Anda, buka **Settings -> Secrets and variables -> Actions**.
2. Tambahkan secret berikut:
   - `UNITY_LICENSE` (isi file `.ulf` dari aktivasi lisensi Unity gratis/Personal via GameCI), **atau** `UNITY_EMAIL` + `UNITY_PASSWORD`.
3. Push ke branch `main`/`master` atau jalankan manual dari tab **Actions**.
4. File `.apk` otomatis disimpan sebagai Artifact bernama **`LastStand-MapLocation-Android-APK`**. Jika secret belum diisi atau kompilasi gagal, workflow akan langsung menampilkan pesan error yang jelas.
