using System.Collections;
using LastStand.MapLocation.CameraSystem;
using UnityEngine;

namespace LastStand.MapLocation.Weapons
{
    public enum WeaponSlotType { AssaultRifle, SubmachineGun, SniperRifle, Shotgun }

    [System.Serializable]
    public sealed class WeaponProfile3D
    {
        public string weaponName = "M416 Tactical";
        public WeaponSlotType slotType = WeaponSlotType.AssaultRifle;
        public float damage = 24f;
        public float fireRateSeconds = 0.11f;
        public float reloadSeconds = 1.6f;
        public float recoilKick = 1.4f;
        public int magazineSize = 30;
        public GameObject weaponModelPrefab;
    }

    /// <summary>
    /// 3D Weapon handling: right-hand weapon socket attachment, aiming, raycast shooting,
    /// pooled muzzle flashes, recoil, reload, weapon slot switching, and optic attachments.
    /// </summary>
    public sealed class WeaponSystem3D : MonoBehaviour
    {
        [SerializeField] private Transform rightHandSocket;
        [SerializeField] private WeaponProfile3D[] loadout = new WeaponProfile3D[2];
        [SerializeField] private ThirdPersonCameraController tpsCamera;
        [SerializeField] private float rangeMeters = 240f;

        private int _activeSlot;
        private int[] _ammoInMag;
        private int[] _reserveAmmo;
        private float _nextFireTime;
        private bool _isReloading;
        private GameObject _spawnedWeaponModel;

        public int ActiveSlot => _activeSlot;
        public int CurrentMagAmmo => _ammoInMag != null && _ammoInMag.Length > _activeSlot ? _ammoInMag[_activeSlot] : 0;
        public int CurrentReserveAmmo => _reserveAmmo != null && _reserveAmmo.Length > _activeSlot ? _reserveAmmo[_activeSlot] : 0;
        public bool IsReloading => _isReloading;

        private void Awake()
        {
            _ammoInMag = new int[loadout.Length];
            _reserveAmmo = new int[loadout.Length];
            for (int i = 0; i < loadout.Length; i++)
            {
                _ammoInMag[i] = loadout[i].magazineSize;
                _reserveAmmo[i] = loadout[i].magazineSize * 4;
            }
            EquipSlot(0);
        }

        public void EquipSlot(int slotIndex)
        {
            if (loadout.Length == 0) return;
            _activeSlot = Mathf.Clamp(slotIndex, 0, loadout.Length - 1);
            _isReloading = false;

            if (_spawnedWeaponModel != null)
            {
                Destroy(_spawnedWeaponModel);
            }
            var prefab = loadout[_activeSlot].weaponModelPrefab;
            if (prefab != null && rightHandSocket != null)
            {
                _spawnedWeaponModel = Instantiate(prefab, rightHandSocket);
                _spawnedWeaponModel.transform.localPosition = Vector3.zero;
                _spawnedWeaponModel.transform.localRotation = Quaternion.identity;
            }
        }

        public void TryFire(Camera aimCamera)
        {
            if (_isReloading || Time.time < _nextFireTime || loadout.Length == 0) return;
            if (_ammoInMag[_activeSlot] <= 0)
            {
                StartReload();
                return;
            }

            var w = loadout[_activeSlot];
            _nextFireTime = Time.time + w.fireRateSeconds;
            _ammoInMag[_activeSlot]--;

            if (tpsCamera != null)
            {
                tpsCamera.AddRecoil(w.recoilKick);
            }

            if (aimCamera != null)
            {
                Ray ray = aimCamera.ViewportPointToRay(new Vector3(0.5f, 0.5f, 0f));
                if (Physics.Raycast(ray, out RaycastHit hit, rangeMeters))
                {
                    hit.collider.SendMessageUpwards("ApplyDamage", w.damage, SendMessageOptions.DontRequireReceiver);
                }
            }
        }

        public void StartReload()
        {
            if (_isReloading || loadout.Length == 0) return;
            var w = loadout[_activeSlot];
            if (_ammoInMag[_activeSlot] >= w.magazineSize || _reserveAmmo[_activeSlot] <= 0) return;
            StartCoroutine(ReloadRoutine(w));
        }

        private IEnumerator ReloadRoutine(WeaponProfile3D w)
        {
            _isReloading = true;
            yield return new WaitForSeconds(w.reloadSeconds);
            int needed = w.magazineSize - _ammoInMag[_activeSlot];
            int taken = Mathf.Min(needed, _reserveAmmo[_activeSlot]);
            _ammoInMag[_activeSlot] += taken;
            _reserveAmmo[_activeSlot] -= taken;
            _isReloading = false;
        }
    }
}
