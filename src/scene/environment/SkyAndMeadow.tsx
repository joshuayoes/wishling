import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

import { createFacetedGeometry } from '../n64Utils';

interface CloudData {
  baseX: number;
  y: number;
  z: number;
  scale: number;
  speed: number;
  seed: number;
}

const CLOUDS: Array<CloudData> = [
  { baseX: 0.25, y: 6.0, z: -7.8, scale: 0.95, speed: 0.1, seed: 11 },
  { baseX: -8.5, y: 7.4, z: -13.5, scale: 1.3, speed: 0.09, seed: 22 },
  { baseX: 9.2, y: 7.1, z: -12.0, scale: 1.15, speed: 0.11, seed: 33 },
  { baseX: 1.8, y: 12.2, z: 24.5, scale: 1.35, speed: 0.08, seed: 44 },
];

function LowPolyCloud({ data }: { data: CloudData }) {
  const groupRef = useRef<THREE.Group>(null);

  const puffs = useMemo(() => {
    return [
      {
        pos: [0, 0.12, 0] as [number, number, number],
        scale: [1.15, 0.72, 0.8] as [number, number, number],
        geom: createFacetedGeometry(new THREE.IcosahedronGeometry(0.68, 1), 0xfaf6f0, {
          variance: 0.04,
          seed: data.seed,
          topTintHex: 0xffffff,
          bottomTintHex: 0xdce7f8,
        }),
      },
      {
        pos: [-0.68, -0.05, 0.08] as [number, number, number],
        scale: [0.85, 0.58, 0.7] as [number, number, number],
        geom: createFacetedGeometry(new THREE.IcosahedronGeometry(0.55, 1), 0xf6f2ec, {
          variance: 0.04,
          seed: data.seed + 3,
          topTintHex: 0xffffff,
          bottomTintHex: 0xd6e2f5,
        }),
      },
      {
        pos: [0.72, -0.06, -0.05] as [number, number, number],
        scale: [0.9, 0.56, 0.68] as [number, number, number],
        geom: createFacetedGeometry(new THREE.IcosahedronGeometry(0.54, 1), 0xf7f3ed, {
          variance: 0.04,
          seed: data.seed + 7,
          topTintHex: 0xffffff,
          bottomTintHex: 0xd7e3f5,
        }),
      },
    ];
  }, [data.seed]);

  useEffect(() => {
    return () => {
      puffs.forEach((p) => p.geom.dispose());
    };
  }, [puffs]);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    const drift = ((data.baseX + t * data.speed + 16) % 32) - 16;
    groupRef.current.position.x = drift;
    groupRef.current.position.y = data.y + Math.sin(t * 0.6 + data.seed) * 0.12;
  });

  return (
    <group ref={groupRef} position={[data.baseX, data.y, data.z]} scale={data.scale}>
      {puffs.map((puff, i) => (
        <mesh key={i} geometry={puff.geom} position={puff.pos} scale={puff.scale}>
          <meshLambertMaterial vertexColors flatShading />
        </mesh>
      ))}
    </group>
  );
}

function DistantTree({
  position,
  scale = 1,
  seed,
  colorHex = 0x5d8f3c,
}: {
  position: [number, number, number];
  scale?: number;
  seed: number;
  colorHex?: number;
}) {
  const { trunkGeom, canopyGeom } = useMemo(() => {
    const trunk = createFacetedGeometry(new THREE.CylinderGeometry(0.24, 0.36, 1.5, 6), 0x7a4e32, {
      variance: 0.06,
      seed,
    });
    const canopy = createFacetedGeometry(new THREE.IcosahedronGeometry(1.25, 1), colorHex, {
      variance: 0.08,
      seed: seed + 17,
      topTintHex: 0x88b94d,
      bottomTintHex: 0x3b672c,
      displace: 0.08,
    });
    return { trunkGeom: trunk, canopyGeom: canopy };
  }, [colorHex, seed]);

  useEffect(() => {
    return () => {
      trunkGeom.dispose();
      canopyGeom.dispose();
    };
  }, [trunkGeom, canopyGeom]);

  return (
    <group position={position} scale={scale}>
      <mesh geometry={trunkGeom} position={[0, 0.72, 0]} castShadow>
        <meshLambertMaterial vertexColors flatShading />
      </mesh>
      <mesh geometry={canopyGeom} position={[0, 2.05, 0]} castShadow receiveShadow>
        <meshLambertMaterial vertexColors flatShading />
      </mesh>
    </group>
  );
}

/**
 * Small distant neighbor cottage behind the back-left trees (visible in the reference image).
 */
function DistantNeighborHouse() {
  return (
    <group position={[-4.9, 0, -7.8]} rotation={[0, 0.32, 0]} scale={0.78}>
      {/* Cream cottage walls */}
      <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.7, 2.1, 2.2]} />
        <meshLambertMaterial color="#ece5d6" flatShading />
      </mesh>
      {/* Roof */}
      <mesh position={[0, 2.55, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[2.35, 1.55, 4]} />
        <meshLambertMaterial color="#a86452" flatShading />
      </mesh>
      {/* Chimney */}
      <mesh position={[-0.75, 2.85, 0.3]} castShadow>
        <boxGeometry args={[0.4, 0.9, 0.4]} />
        <meshLambertMaterial color="#c8b9ae" flatShading />
      </mesh>
      {/* Tiny windows */}
      <mesh position={[-0.55, 1.15, 1.12]}>
        <boxGeometry args={[0.48, 0.52, 0.06]} />
        <meshLambertMaterial color="#91a8c4" flatShading />
      </mesh>
      <mesh position={[0.55, 1.15, 1.12]}>
        <boxGeometry args={[0.48, 0.52, 0.06]} />
        <meshLambertMaterial color="#91a8c4" flatShading />
      </mesh>
    </group>
  );
}

export function SkyAndMeadow() {
  const { skyGeom, meadowGeom, hillGeoms } = useMemo(() => {
    // Vertex-colored sky dome for a crisp N64 zenith-to-horizon gradient
    const sphere = new THREE.SphereGeometry(54, 24, 16);
    const pos = sphere.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const topColor = new THREE.Color('#5a98f2');
    const midColor = new THREE.Color('#86beff');
    const horizonColor = new THREE.Color('#cbe3ff');
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const ny = Math.max(0, Math.min(1, (pos.getY(i) + 6) / 36));
      if (ny > 0.45) {
        c.copy(midColor).lerp(topColor, (ny - 0.45) / 0.55);
      } else {
        c.copy(horizonColor).lerp(midColor, ny / 0.45);
      }
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    sphere.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    // Gentle low-poly perimeter hills for a complete 360° N64 world
    const hills = [
      { pos: [-11, -0.5, -13] as [number, number, number], scale: [7.5, 2.5, 5.5] as [number, number, number], seed: 81 },
      { pos: [11, -0.6, -12] as [number, number, number], scale: [8.0, 2.4, 6.0] as [number, number, number], seed: 82 },
      { pos: [0, -0.7, -16] as [number, number, number], scale: [10.0, 2.8, 5.5] as [number, number, number], seed: 83 },
      { pos: [-14, -0.7, 2] as [number, number, number], scale: [6.0, 2.0, 8.0] as [number, number, number], seed: 84 },
      { pos: [14, -0.7, 2] as [number, number, number], scale: [6.0, 2.0, 8.0] as [number, number, number], seed: 85 },
      { pos: [0, -0.8, 16] as [number, number, number], scale: [12.0, 2.0, 5.0] as [number, number, number], seed: 86 },
    ].map((h) => ({
      ...h,
      geom: createFacetedGeometry(new THREE.IcosahedronGeometry(1, 1), 0x76a847, {
        variance: 0.05,
        seed: h.seed,
        topTintHex: 0x91bf56,
        bottomTintHex: 0x5c8c38,
      }),
    }));

    const meadowPlane = new THREE.PlaneGeometry(68, 68, 28, 28);
    meadowPlane.rotateX(-Math.PI / 2);
    const meadow = createFacetedGeometry(meadowPlane, 0x7aa846, {
      variance: 0.03,
      seed: 707,
    });

    return { skyGeom: sphere, meadowGeom: meadow, hillGeoms: hills };
  }, []);

  useEffect(() => {
    return () => {
      skyGeom.dispose();
      meadowGeom.dispose();
      hillGeoms.forEach((h) => h.geom.dispose());
    };
  }, [skyGeom, meadowGeom, hillGeoms]);

  return (
    <group>
      {/* Sky dome */}
      <mesh geometry={skyGeom} renderOrder={-1}>
        <meshBasicMaterial vertexColors side={THREE.BackSide} fog={false} depthWrite={false} />
      </mesh>

      {/* Surrounding green meadow floor */}
      <mesh geometry={meadowGeom} position={[0, -0.04, 0]} receiveShadow>
        <meshLambertMaterial vertexColors flatShading />
      </mesh>

      {/* Low-poly distant hills */}
      {hillGeoms.map((h, i) => (
        <mesh key={i} geometry={h.geom} position={h.pos} scale={h.scale} receiveShadow>
          <meshLambertMaterial vertexColors flatShading />
        </mesh>
      ))}

      {/* Distant neighbor house visible past the back-left corner */}
      <DistantNeighborHouse />

      {/* Background low-poly trees framing the neighborhood */}
      <DistantTree position={[-5.1, 0, -4.7]} scale={1.15} seed={101} colorHex={0x6b9e3e} />
      <DistantTree position={[-2.9, 0, -6.5]} scale={1.08} seed={102} colorHex={0x5c8f3b} />
      <DistantTree position={[-7.2, 0, -5.8]} scale={1.3} seed={103} colorHex={0x578836} />
      <DistantTree position={[4.9, 0, -5.0]} scale={1.25} seed={104} colorHex={0x5c8d3b} />
      <DistantTree position={[8.2, 0, -4.4]} scale={1.1} seed={105} colorHex={0x6d9e40} />
      <DistantTree position={[-8.6, 0, -1.6]} scale={1.12} seed={106} colorHex={0x62963b} />
      <DistantTree position={[9.2, 0, 1.4]} scale={1.05} seed={107} colorHex={0x60913d} />
      <DistantTree position={[1.8, 0, -8.8]} scale={1.35} seed={108} colorHex={0x558434} />

      {/* Drifting faceted N64 clouds */}
      {CLOUDS.map((cloud, i) => (
        <LowPolyCloud key={i} data={cloud} />
      ))}
    </group>
  );
}
