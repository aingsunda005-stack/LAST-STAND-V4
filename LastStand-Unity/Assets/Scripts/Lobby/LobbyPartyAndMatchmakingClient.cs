using System;
using System.Collections;
using System.Text;
using UnityEngine;
using UnityEngine.Networking;
using UnityEngine.SceneManagement;

namespace LastStand.MapLocation.Lobby
{
    [Serializable]
    public sealed class MatchModeSelection
    {
        public string mode = "BattleRoyale";   // BattleRoyale, ClashSquad, TrainingGround, CustomRoom
        public string teamSize = "Squad";      // Solo, Duo, Squad
        public string queueType = "Ranked";    // Ranked, Casual
        public string mapId = "emerald_island";
    }

    /// <summary>
    /// Coordinates 4-player Party status (Ready/Not Ready, Invite, Join, Leave, Kick),
    /// Team Chat & Voice state, Matchmaking start/cancel, and real async Scene loading progress.
    /// </summary>
    public sealed class LobbyPartyAndMatchmakingClient : MonoBehaviour
    {
        [SerializeField] private string apiBaseUrl = "http://localhost:3000";
        [SerializeField] private string battleRoyaleSceneName = "LastStandMap";

        private string _bearerToken;
        private MatchModeSelection _selection = new MatchModeSelection();

        public MatchModeSelection CurrentSelection => _selection;
        public bool IsMatchmaking { get; private set; }
        public float LoadingProgress { get; private set; }

        public event Action<float, string> OnLoadingStageChanged;
        public event Action<string> OnMatchmakingFailed;

        public void SetSessionToken(string token)
        {
            _bearerToken = token;
        }

        public void SelectMode(string mode, string teamSize, string queueType, string mapId)
        {
            _selection.mode = mode;
            _selection.teamSize = teamSize;
            _selection.queueType = queueType;
            _selection.mapId = mapId;
            StartCoroutine(PostJson("/api/party/mode", JsonUtility.ToJson(_selection), null));
        }

        public void SetReady(bool ready)
        {
            StartCoroutine(PostJson("/api/party/ready", ready ? "{\"ready\":true}" : "{\"ready\":false}", null));
        }

        public void InviteFriend(string friendId)
        {
            StartCoroutine(PostJson("/api/friends/invite", $"{{\"friendId\":\"{friendId}\"}}", null));
        }

        public void JoinPartyByCode(string code)
        {
            StartCoroutine(PostJson("/api/party/join", $"{{\"code\":\"{code}\"}}", null));
        }

        public void LeaveParty()
        {
            StartCoroutine(PostJson("/api/party/leave", "{}", null));
        }

        public void KickMember(string targetId)
        {
            StartCoroutine(PostJson("/api/party/kick", $"{{\"targetId\":\"{targetId}\"}}", null));
        }

        public void StartMatchmakingAndLoadScene()
        {
            if (IsMatchmaking) return;
            IsMatchmaking = true;
            StartCoroutine(MatchmakingAndAsyncLoadRoutine());
        }

        public void CancelMatchmaking()
        {
            IsMatchmaking = false;
            StartCoroutine(PostJson("/api/matchmaking/cancel", "{}", null));
        }

        private IEnumerator MatchmakingAndAsyncLoadRoutine()
        {
            bool requestOk = false;
            string failure = null;

            yield return PostJson("/api/matchmaking/start", "{}", (ok, err) =>
            {
                requestOk = ok;
                failure = err;
            });

            if (!requestOk)
            {
                IsMatchmaking = false;
                OnMatchmakingFailed?.Invoke(string.IsNullOrEmpty(failure) ? "Matchmaking failed." : failure);
                yield break;
            }

            OnLoadingStageChanged?.Invoke(0.15f, "Match found. Streaming 3D Battle Royale terrain...");
            AsyncOperation asyncLoad = SceneManager.LoadSceneAsync(battleRoyaleSceneName);
            if (asyncLoad == null)
            {
                IsMatchmaking = false;
                OnMatchmakingFailed?.Invoke("Target Battle Royale scene not found in Build Settings.");
                yield break;
            }

            asyncLoad.allowSceneActivation = false;
            while (!asyncLoad.isDone)
            {
                float realProgress = Mathf.Clamp01(asyncLoad.progress / 0.9f);
                LoadingProgress = 0.15f + realProgress * 0.85f;
                OnLoadingStageChanged?.Invoke(
                    LoadingProgress,
                    realProgress >= 0.99f ? "Deploying aircraft & squad..." : "Loading 3D island assets..."
                );
                if (asyncLoad.progress >= 0.9f)
                {
                    asyncLoad.allowSceneActivation = true;
                }
                yield return null;
            }
            IsMatchmaking = false;
        }

        private IEnumerator PostJson(string route, string jsonBody, Action<bool, string> onDone)
        {
            if (Application.internetReachability == NetworkReachability.NotReachable)
            {
                onDone?.Invoke(false, "Tidak ada koneksi internet. Periksa jaringan Anda.");
                yield break;
            }

            if (string.IsNullOrEmpty(_bearerToken))
            {
                onDone?.Invoke(false, "Session token missing.");
                yield break;
            }

            using (var req = new UnityWebRequest(apiBaseUrl + route, "POST"))
            {
                byte[] bodyRaw = Encoding.UTF8.GetBytes(jsonBody);
                req.uploadHandler = new UploadHandlerRaw(bodyRaw);
                req.downloadHandler = new DownloadHandlerBuffer();
                req.timeout = 12;
                req.SetRequestHeader("Content-Type", "application/json");
                req.SetRequestHeader("Authorization", "Bearer " + _bearerToken);

                yield return req.SendWebRequest();
                bool ok = req.result == UnityWebRequest.Result.Success;
                onDone?.Invoke(ok, ok ? null : (string.IsNullOrEmpty(req.downloadHandler.text) ? req.error : req.downloadHandler.text));
            }
        }
    }
}
