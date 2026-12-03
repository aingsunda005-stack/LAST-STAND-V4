using System.Collections.Generic;
using LastStand.MapLocation.Core;
using UnityEngine;

namespace LastStand.MapLocation.World
{
    /// <summary>
    /// Generates an enterable building with solid wall colliders, doorway cutout, door, roof, and interior cover props.
    /// </summary>
    public sealed class BuildingStructure : MonoBehaviour
    {
        public Vector3 InteriorSpawnPoint { get; private set; }
        public RegionType Region { get; private set; }

        public static BuildingStructure CreateBuilding(
            Transform parent,
            string buildingName,
            RegionType region,
            Vector3 centerPos,
            Vector3 size,
            float yawDegrees,
            Color wallColor,
            Color roofColor,
            Color interiorPropColor,
            bool addUpperStory = false)
        {
            var root = new GameObject(buildingName);
            root.transform.SetParent(parent, false);
            root.transform.position = centerPos;
            root.transform.rotation = Quaternion.Euler(0f, yawDegrees, 0f);
            root.layer = 9; // Buildings layer

            var building = root.AddComponent<BuildingStructure>();
            building.Region = region;

            float w = size.x;
            float h = size.y;
            float d = size.z;
            float wallThickness = 0.45f;
            float doorWidth = Mathf.Min(2.4f, w * 0.36f);
            float doorHeight = Mathf.Min(2.7f, h * 0.72f);

            var renderers = new List<Renderer>();
            Material wallMat = PerformanceOptimizer.GetInstancedMaterial(wallColor, 0.2f);
            Material floorMat = PerformanceOptimizer.GetInstancedMaterial(new Color(0.28f, 0.29f, 0.31f), 0.1f);
            Material roofMat = PerformanceOptimizer.GetInstancedMaterial(roofColor, 0.15f);
            Material doorMat = PerformanceOptimizer.GetInstancedMaterial(new Color(0.45f, 0.30f, 0.18f), 0.35f);
            Material propMat = PerformanceOptimizer.GetInstancedMaterial(interiorPropColor, 0.25f);

            // Solid interior floor slab
            renderers.Add(CreateWallPart(root.transform, "Floor", new Vector3(0f, 0.08f, 0f), new Vector3(w, 0.16f, d), floorMat));

            // Back, Left, Right solid walls with BoxColliders
            renderers.Add(CreateWallPart(root.transform, "Wall_Back", new Vector3(0f, h * 0.5f, d * 0.5f), new Vector3(w, h, wallThickness), wallMat));
            renderers.Add(CreateWallPart(root.transform, "Wall_Left", new Vector3(-w * 0.5f, h * 0.5f, 0f), new Vector3(wallThickness, h, d), wallMat));
            renderers.Add(CreateWallPart(root.transform, "Wall_Right", new Vector3(w * 0.5f, h * 0.5f, 0f), new Vector3(wallThickness, h, d), wallMat));

            // Front wall split around doorway opening for player entry/exit
            float sideSegmentW = (w - doorWidth) * 0.5f;
            if (sideSegmentW > 0.2f)
            {
                renderers.Add(CreateWallPart(root.transform, "Wall_Front_L", new Vector3(-(doorWidth * 0.5f + sideSegmentW * 0.5f), h * 0.5f, -d * 0.5f), new Vector3(sideSegmentW, h, wallThickness), wallMat));
                renderers.Add(CreateWallPart(root.transform, "Wall_Front_R", new Vector3(doorWidth * 0.5f + sideSegmentW * 0.5f, h * 0.5f, -d * 0.5f), new Vector3(sideSegmentW, h, wallThickness), wallMat));
            }
            float lintelH = h - doorHeight;
            if (lintelH > 0.2f)
            {
                renderers.Add(CreateWallPart(root.transform, "Wall_Front_Top", new Vector3(0f, doorHeight + lintelH * 0.5f, -d * 0.5f), new Vector3(doorWidth, lintelH, wallThickness), wallMat));
            }

            // Interactive hinged door in doorway
            var hinge = new GameObject("DoorHinge");
            hinge.transform.SetParent(root.transform, false);
            hinge.transform.localPosition = new Vector3(-doorWidth * 0.5f, 0.16f, -d * 0.5f);
            var doorPanel = CreateWallPart(hinge.transform, "DoorPanel", new Vector3(doorWidth * 0.5f, doorHeight * 0.5f, 0f), new Vector3(doorWidth - 0.1f, doorHeight - 0.1f, 0.14f), doorMat);
            var doorCtrl = doorPanel.gameObject.AddComponent<DoorController>();
            doorCtrl.Initialize(hinge.transform);
            renderers.Add(doorPanel);

            // Roof (and optional upper tower block for City high-rises)
            renderers.Add(CreateWallPart(root.transform, "Roof", new Vector3(0f, h + 0.18f, 0f), new Vector3(w + 0.6f, 0.36f, d + 0.6f), roofMat));
            if (addUpperStory)
            {
                float upperH = h * 1.4f;
                renderers.Add(CreateWallPart(root.transform, "UpperTower", new Vector3(0f, h + upperH * 0.5f + 0.36f, 0f), new Vector3(w * 0.92f, upperH, d * 0.92f), wallMat));
            }

            // Interior cover furniture (table / counter / storage crates)
            renderers.Add(CreateWallPart(root.transform, "Interior_Cover_Table", new Vector3(-w * 0.22f, 0.65f, d * 0.18f), new Vector3(1.8f, 0.95f, 1.0f), propMat));
            renderers.Add(CreateWallPart(root.transform, "Interior_Cover_Crate", new Vector3(w * 0.24f, 0.72f, d * 0.22f), new Vector3(1.2f, 1.1f, 1.2f), propMat));

            building.InteriorSpawnPoint = root.transform.TransformPoint(new Vector3(0f, 0.3f, 0.2f));
            PerformanceOptimizer.AttachSingleMeshLod(root, renderers.ToArray(), 0.03f);
            return building;
        }

        private static Renderer CreateWallPart(Transform parent, string partName, Vector3 localPos, Vector3 scale, Material mat)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = partName;
            go.layer = 9;
            go.isStatic = partName != "DoorPanel";
            go.transform.SetParent(parent, false);
            go.transform.localPosition = localPos;
            go.transform.localScale = scale;

            var renderer = go.GetComponent<Renderer>();
            renderer.sharedMaterial = mat;
            return renderer;
        }
    }
}
