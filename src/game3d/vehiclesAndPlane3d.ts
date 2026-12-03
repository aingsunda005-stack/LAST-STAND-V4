import * as THREE from 'three';
import { VehicleEntity, VehicleType } from './types3d';

export interface AirplaneMesh3D {
  group: THREE.Group;
  propellers: THREE.Object3D[];
  strobeMesh: THREE.Mesh;
  dispose: () => void;
}

export function buildAirplane3D(): AirplaneMesh3D {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.48 });
  const wingMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.52, metalness: 0.45 });
  const cockpitMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.15,
    metalness: 0.8,
    emissive: 0x0369a1,
    emissiveIntensity: 0.45,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45, metalness: 0.2 });
  const propMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.6 });
  const strobeMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

  const geos: THREE.BufferGeometry[] = [];
  const make = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    geos.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    group.add(m);
    return m;
  };

  // Fuselage along +Z forward
  const body = make(new THREE.CylinderGeometry(2.6, 2.2, 26, 14), hullMat, 0, 0, 0);
  body.rotation.x = Math.PI * 0.5;

  const nose = make(new THREE.ConeGeometry(2.6, 5.5, 14), hullMat, 0, -0.2, 15.7);
  nose.rotation.x = Math.PI * 0.5;

  const cockpit = make(new THREE.BoxGeometry(2.8, 1.4, 3.2), cockpitMat, 0, 1.5, 12.2);
  cockpit.rotation.x = 0.25;

  // Accent livery stripe
  make(new THREE.BoxGeometry(5.35, 0.7, 19), stripeMat, 0, 0.2, 0.5);

  // High main wings
  make(new THREE.BoxGeometry(36, 0.65, 5.4), wingMat, 0, 1.8, 1.5);

  // Tail fin + horizontal stabilizers
  make(new THREE.BoxGeometry(0.7, 6.2, 4.5), stripeMat, 0, 3.8, -11.5);
  make(new THREE.BoxGeometry(13.5, 0.5, 3.2), wingMat, 0, 1.1, -11.8);

  // 4 Turboprop nacelles & spinning propellers
  const propellers: THREE.Object3D[] = [];
  const propOffsets = [-12, -6, 6, 12];
  const propGeo = new THREE.BoxGeometry(3.4, 0.3, 0.14);
  geos.push(propGeo);

  for (const px of propOffsets) {
    const nac = make(new THREE.CylinderGeometry(0.72, 0.65, 3.8, 10), wingMat, px, 1.3, 3.4);
    nac.rotation.x = Math.PI * 0.5;

    const hub = new THREE.Group();
    hub.position.set(px, 1.3, 5.4);
    const b1 = new THREE.Mesh(propGeo, propMat);
    const b2 = new THREE.Mesh(propGeo, propMat);
    b2.rotation.z = Math.PI * 0.5;
    hub.add(b1, b2);
    group.add(hub);
    propellers.push(hub);
  }

  // Belly beacon strobe
  const strobeMesh = make(new THREE.SphereGeometry(0.55, 8, 8), strobeMat, 0, -2.7, -4);

  return {
    group,
    propellers,
    strobeMesh,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      hullMat.dispose();
      wingMat.dispose();
      cockpitMat.dispose();
      stripeMat.dispose();
      propMat.dispose();
      strobeMat.dispose();
    },
  };
}

export interface VehicleMesh3D {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  dispose: () => void;
}

export function buildVehicleMesh3D(type: VehicleType): VehicleMesh3D {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const geos: THREE.BufferGeometry[] = [];

  const bodyColor = type === 'jeep' ? 0x3f6212 : type === 'moto' ? 0xd97706 : 0x334155;
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.45, metalness: 0.42 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75, metalness: 0.25 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.9, metalness: 0.05 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.12,
    metalness: 0.85,
    transparent: true,
    opacity: 0.72,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfef08a,
    emissiveIntensity: 0.8,
  });

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    geos.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  if (type === 'moto') {
    // 3D Trail Motorbike
    add(new THREE.BoxGeometry(0.42, 0.5, 2.1), bodyMat, 0, 0.85, 0);
    add(new THREE.BoxGeometry(0.36, 0.25, 0.95), trimMat, 0, 1.05, -0.2);
    const fork = add(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 8), trimMat, 0, 1.05, 0.9);
    fork.rotation.x = -0.3;
    add(new THREE.BoxGeometry(0.95, 0.08, 0.08), trimMat, 0, 1.48, 0.78);
    add(new THREE.SphereGeometry(0.14, 8, 8), headMat, 0, 1.25, 1.08);

    const wGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.22, 14);
    wGeo.rotateZ(Math.PI * 0.5);
    geos.push(wGeo);
    for (const wz of [1.02, -1.02]) {
      const w = new THREE.Mesh(wGeo, tireMat);
      w.position.set(0, 0.48, wz);
      w.castShadow = true;
      group.add(w);
      wheels.push(w);
    }
  } else if (type === 'jeep') {
    // Tactical 4x4 Jeep
    add(new THREE.BoxGeometry(2.45, 0.95, 4.9), bodyMat, 0, 1.05, 0);
    add(new THREE.BoxGeometry(2.2, 0.85, 2.3), trimMat, 0, 1.9, -0.3);
    add(new THREE.BoxGeometry(2.15, 0.65, 0.14), glassMat, 0, 1.85, 0.88);
    add(new THREE.BoxGeometry(2.5, 0.35, 0.35), trimMat, 0, 0.9, 2.55); // bullbar
    add(new THREE.SphereGeometry(0.18, 8, 8), headMat, -0.82, 1.15, 2.48);
    add(new THREE.SphereGeometry(0.18, 8, 8), headMat, 0.82, 1.15, 2.48);

    // Spare tire on rear
    const spare = add(new THREE.CylinderGeometry(0.55, 0.55, 0.32, 14), tireMat, 0, 1.25, -2.55);
    spare.rotation.x = Math.PI * 0.5;

    const wGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.42, 14);
    wGeo.rotateZ(Math.PI * 0.5);
    geos.push(wGeo);
    for (const [wx, wz] of [
      [-1.3, 1.65],
      [1.3, 1.65],
      [-1.3, -1.65],
      [1.3, -1.65],
    ]) {
      const w = new THREE.Mesh(wGeo, tireMat);
      w.position.set(wx, 0.62, wz);
      w.castShadow = true;
      group.add(w);
      wheels.push(w);
    }
  } else {
    // Tactical Sedan (Mobil)
    add(new THREE.BoxGeometry(2.25, 0.78, 4.8), bodyMat, 0, 0.85, 0);
    add(new THREE.BoxGeometry(1.95, 0.68, 2.25), bodyMat, 0, 1.56, -0.15);
    add(new THREE.BoxGeometry(1.88, 0.54, 2.34), glassMat, 0, 1.55, -0.15);
    add(new THREE.SphereGeometry(0.16, 8, 8), headMat, -0.78, 0.92, 2.42);
    add(new THREE.SphereGeometry(0.16, 8, 8), headMat, 0.78, 0.92, 2.42);

    const wGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.34, 14);
    wGeo.rotateZ(Math.PI * 0.5);
    geos.push(wGeo);
    for (const [wx, wz] of [
      [-1.16, 1.55],
      [1.16, 1.55],
      [-1.16, -1.55],
      [1.16, -1.55],
    ]) {
      const w = new THREE.Mesh(wGeo, tireMat);
      w.position.set(wx, 0.48, wz);
      w.castShadow = true;
      group.add(w);
      wheels.push(w);
    }
  }

  return {
    group,
    wheels,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      bodyMat.dispose();
      trimMat.dispose();
      tireMat.dispose();
      glassMat.dispose();
      headMat.dispose();
    },
  };
}

export function createInitialVehicles(groundHeightAt: (x: number, z: number) => number): VehicleEntity[] {
  const specs: Array<{ id: string; type: VehicleType; label: string; x: number; z: number; heading: number }> = [
    { id: 'veh_city_sedan_1', type: 'sedan', label: 'Nawasena Metro Sedan', x: 1320, z: 1495, heading: 0 },
    { id: 'veh_city_moto_1', type: 'moto', label: 'City Trail Motorbike', x: 1365, z: 1410, heading: Math.PI * 0.5 },
    { id: 'veh_city_jeep_1', type: 'jeep', label: 'Hospital Recon Jeep', x: 1185, z: 1445, heading: -Math.PI * 0.5 },
    { id: 'veh_harbor_sedan', type: 'sedan', label: 'Black Harbor Sedan', x: 3045, z: 3245, heading: Math.PI },
    { id: 'veh_harbor_jeep', type: 'jeep', label: 'Dockyard Jeep 4x4', x: 2870, z: 3255, heading: Math.PI * 0.5 },
    { id: 'veh_valley_jeep', type: 'jeep', label: 'Green Valley Jeep 4x4', x: 960, z: 2680, heading: Math.PI * 0.25 },
    { id: 'veh_valley_moto', type: 'moto', label: 'Village Motorbike', x: 930, z: 2770, heading: -Math.PI * 0.4 },
    { id: 'veh_iron_jeep', type: 'jeep', label: 'Iron Base Military Jeep', x: 2495, z: 1645, heading: -Math.PI * 0.5 },
    { id: 'veh_iron_moto', type: 'moto', label: 'Base Patrol Motorbike', x: 2430, z: 1715, heading: 0 },
    { id: 'veh_forest_jeep', type: 'jeep', label: 'Shadow Forest Jeep 4x4', x: 2820, z: 1095, heading: -Math.PI * 0.5 },
    { id: 'veh_frost_jeep', type: 'jeep', label: 'Frost Peak Alpine Jeep', x: 2015, z: 655, heading: Math.PI * 0.3 },
    { id: 'veh_factory_sedan', type: 'sedan', label: 'Rust Factory Sedan', x: 3260, z: 2145, heading: Math.PI * 0.5 },
    { id: 'veh_beach_moto', type: 'moto', label: 'Sunset Beach Motorbike', x: 810, z: 3355, heading: Math.PI * 0.6 },
    { id: 'veh_canyon_jeep', type: 'jeep', label: 'Red Canyon Quarry Jeep', x: 705, z: 1690, heading: -Math.PI * 0.3 },
    { id: 'veh_sky_sedan', type: 'sedan', label: 'Sky Terminal Cruiser', x: 1720, z: 3290, heading: Math.PI * 0.5 },
    { id: 'veh_lake_moto', type: 'moto', label: 'Crystal Lake Bridge Bike', x: 2060, z: 2290, heading: Math.PI * 0.5 },
    { id: 'veh_echo_jeep', type: 'jeep', label: 'Echo Ridge Rover 4x4', x: 3325, z: 1410, heading: -Math.PI * 0.6 },
  ];

  return specs.map((s) => {
    void groundHeightAt(s.x, s.z);
    const isMoto = s.type === 'moto';
    const isJeep = s.type === 'jeep';
    return {
      id: s.id,
      type: s.type,
      label: s.label,
      x: s.x,
      z: s.z,
      heading: s.heading,
      speed: 0,
      maxSpeed: isMoto ? 66 : isJeep ? 52 : 58,
      accel: isMoto ? 42 : isJeep ? 30 : 35,
      turnRate: isMoto ? 2.5 : isJeep ? 1.85 : 2.1,
      health: isMoto ? 180 : isJeep ? 380 : 260,
      maxHealth: isMoto ? 180 : isJeep ? 380 : 260,
      occupantPlayerId: null,
      wheelSpin: 0,
      steerAngle: 0,
    };
  });
}
