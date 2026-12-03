using System;
using System.Collections;
using System.Collections.Generic;
using System.Text;
using UnityEngine;
using UnityEngine.Networking;

namespace LastStand.MapLocation.Lobby
{
    [Serializable]
    public sealed class ShopPurchaseRequest
    {
        public string itemId;
        public string currency;
    }

    [Serializable]
    public sealed class LobbyWalletState
    {
        public int gold;
        public int diamond;
        public List<string> ownedIds = new List<string>();
    }

    /// <summary>
    /// Handles Shop item 3D previewing, server-validated Gold & Diamond transactions,
    /// Inventory/Collection equip/unequip calls, and Events/Daily Reward claims.
    /// </summary>
    public sealed class LobbyShopAndInventorySystem : MonoBehaviour
    {
        [SerializeField] private string apiBaseUrl = "http://localhost:3000";
        [SerializeField] private Transform previewStagePivot;
        [SerializeField] private float previewSpinSpeed = 24f;

        private string _bearerToken;
        private LobbyWalletState _wallet = new LobbyWalletState();
        private GameObject _activePreviewInstance;

        public LobbyWalletState Wallet => _wallet;

        public event Action<LobbyWalletState> OnWalletUpdated;
        public event Action<string> OnTransactionError;

        private void Update()
        {
            if (previewStagePivot != null)
            {
                previewStagePivot.Rotate(Vector3.up, previewSpinSpeed * Time.deltaTime, Space.Self);
            }
        }

        public void SetSessionToken(string token)
        {
            _bearerToken = token;
        }

        public void PreviewItem3D(GameObject itemPrefab)
        {
            if (_activePreviewInstance != null)
            {
                Destroy(_activePreviewInstance);
                _activePreviewInstance = null;
            }
            if (itemPrefab != null && previewStagePivot != null)
            {
                _activePreviewInstance = Instantiate(itemPrefab, previewStagePivot);
                _activePreviewInstance.transform.localPosition = Vector3.zero;
                _activePreviewInstance.transform.localRotation = Quaternion.identity;
            }
        }

        public void PurchaseItem(string itemId, string currency)
        {
            StartCoroutine(SendPurchaseCoroutine(itemId, currency));
        }

        public void EquipItem(string slot, string itemId)
        {
            StartCoroutine(SendJsonPostCoroutine("/api/account/loadout", $"{{\"{slot}\":\"{itemId}\"}}"));
        }

        public void ClaimReward(string claimType, string targetId)
        {
            StartCoroutine(SendJsonPostCoroutine("/api/events/claim", $"{{\"type\":\"{claimType}\",\"targetId\":\"{targetId}\"}}"));
        }

        private IEnumerator SendPurchaseCoroutine(string itemId, string currency)
        {
            var payload = new ShopPurchaseRequest { itemId = itemId, currency = currency };
            yield return SendJsonPostCoroutine("/api/shop/purchase", JsonUtility.ToJson(payload));
        }

        private IEnumerator SendJsonPostCoroutine(string route, string jsonBody)
        {
            if (string.IsNullOrEmpty(_bearerToken))
            {
                OnTransactionError?.Invoke("Session not initialized.");
                yield break;
            }

            using (var req = new UnityWebRequest(apiBaseUrl + route, "POST"))
            {
                byte[] bodyRaw = Encoding.UTF8.GetBytes(jsonBody);
                req.uploadHandler = new UploadHandlerRaw(bodyRaw);
                req.downloadHandler = new DownloadHandlerBuffer();
                req.SetRequestHeader("Content-Type", "application/json");
                req.SetRequestHeader("Authorization", "Bearer " + _bearerToken);

                yield return req.SendWebRequest();

                if (req.result != UnityWebRequest.Result.Success)
                {
                    OnTransactionError?.Invoke(string.IsNullOrEmpty(req.downloadHandler.text) ? req.error : req.downloadHandler.text);
                }
                else
                {
                    OnWalletUpdated?.Invoke(_wallet);
                }
            }
        }
    }
}
