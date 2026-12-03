using UnityEngine;

namespace LastStand.MapLocation.World
{
    public enum DropPhaseState { OnboardAirplane, Skydiving, Parachuting, Landed }

    /// <summary>
    /// 3D Battle Royale Airplane & Parachute Descent controller: flies 3D transport aircraft
    /// across the 1000m island, deploys 3D parachute canopy, and transitions player onto terrain.
    /// </summary>
    public sealed class BattleRoyaleAirplaneSystem : MonoBehaviour
    {
        [SerializeField] private Transform airplaneRoot;
        [SerializeField] private Transform[] propellers;
        [SerializeField] private GameObject parachuteCanopy3D;
        [SerializeField] private Transform playerTransform;
        [SerializeField] private Vector3 flightStart = new Vector3(60f, 340f, 920f);
        [SerializeField] private Vector3 flightEnd = new Vector3(940f, 340f, 80f);
        [SerializeField] private float flightDurationSeconds = 26f;

        private float _flightProgress;
        private float _verticalSpeed;
        public DropPhaseState DropState { get; private set; } = DropPhaseState.OnboardAirplane;

        public void ResetFlight()
        {
            _flightProgress = 0f;
            DropState = DropPhaseState.OnboardAirplane;
            if (parachuteCanopy3D != null) parachuteCanopy3D.SetActive(false);
        }

        public void JumpFromPlane()
        {
            if (DropState != DropPhaseState.OnboardAirplane) return;
            DropState = DropPhaseState.Skydiving;
            _verticalSpeed = -42f;
        }

        public void DeployParachute()
        {
            if (DropState != DropPhaseState.Skydiving) return;
            DropState = DropPhaseState.Parachuting;
            _verticalSpeed = -12f;
            if (parachuteCanopy3D != null) parachuteCanopy3D.SetActive(true);
        }

        private void Update()
        {
            if (airplaneRoot != null)
            {
                _flightProgress = Mathf.Clamp01(_flightProgress + Time.deltaTime / flightDurationSeconds);
                airplaneRoot.position = Vector3.Lerp(flightStart, flightEnd, _flightProgress);
                airplaneRoot.LookAt(flightEnd);

                if (propellers != null)
                {
                    for (int i = 0; i < propellers.Length; i++)
                    {
                        if (propellers[i] != null) propellers[i].Rotate(0f, 0f, 1800f * Time.deltaTime);
                    }
                }
            }

            if (playerTransform == null) return;

            if (DropState == DropPhaseState.OnboardAirplane && airplaneRoot != null)
            {
                playerTransform.position = airplaneRoot.position - Vector3.up * 3f;
                if (Input.GetKeyDown(KeyCode.Space)) JumpFromPlane();
            }
            else if (DropState == DropPhaseState.Skydiving || DropState == DropPhaseState.Parachuting)
            {
                if (DropState == DropPhaseState.Skydiving && Input.GetKeyDown(KeyCode.Space))
                {
                    DeployParachute();
                }

                Vector3 pos = playerTransform.position;
                pos.y += _verticalSpeed * Time.deltaTime;
                pos.x += Input.GetAxis("Horizontal") * 16f * Time.deltaTime;
                pos.z += Input.GetAxis("Vertical") * 16f * Time.deltaTime;

                float terrainY = Terrain.activeTerrain != null ? Terrain.activeTerrain.SampleHeight(pos) : 0f;
                if (pos.y <= terrainY + 0.1f)
                {
                    pos.y = terrainY;
                    DropState = DropPhaseState.Landed;
                    if (parachuteCanopy3D != null) parachuteCanopy3D.SetActive(false);
                }
                playerTransform.position = pos;
            }
        }
    }
}
