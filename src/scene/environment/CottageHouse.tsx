import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

import {
  createDoormatTexture,
  createFacetedGeometry,
  createGinghamTexture,
  createRoofTileTexture,
  createSidingTexture,
  createWoodPlankTexture,
} from '../n64Utils';

/**
 * Complete 360-degree cozy yellow N64 cottage matching the reference scene:
 * checkered terracotta roof, yellow clapboard siding, wooden porch with steps & railing,
 * shuttered window, red paneled door, glowing black lantern, potted daisies,
 * porch bench with red-and-white gingham cushion, and silver watering can.
 */
export function CottageHouse() {
  const resources = useMemo(() => {
    const roofTex = createRoofTileTexture();
    const sidingTex = createSidingTexture();
    const porchWoodTex = createWoodPlankTexture(0xc7894c);
    const ginghamTex = createGinghamTexture();
    const doormatTex = createDoormatTexture();

    // Triangular front and back gable wall geometry
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-2.5, 0);
    gableShape.lineTo(2.5, 0);
    gableShape.lineTo(0, 1.65);
    gableShape.closePath();
    const gableGeom = new THREE.ExtrudeGeometry(gableShape, {
      depth: 3.1,
      bevelEnabled: false,
    });
    gableGeom.translate(0, 0, -1.55);

    // Potted flower foliage
    const bushGeom = createFacetedGeometry(new THREE.IcosahedronGeometry(0.24, 1), 0x4f8c3a, {
      variance: 0.08,
      seed: 311,
      topTintHex: 0x76b848,
      bottomTintHex: 0x356829,
    });

    return {
      roofTex,
      sidingTex,
      porchWoodTex,
      ginghamTex,
      doormatTex,
      gableGeom,
      bushGeom,
    };
  }, []);

  useEffect(() => {
    return () => {
      resources.roofTex.dispose();
      resources.sidingTex.dispose();
      resources.porchWoodTex.dispose();
      resources.ginghamTex.dispose();
      resources.doormatTex.dispose();
      resources.gableGeom.dispose();
      resources.bushGeom.dispose();
    };
  }, [resources]);

  // Roof slope geometry: spans half-width 2.95, rise 1.85
  const slopeAngle = Math.atan2(1.82, 2.85);
  const slopeLen = Math.hypot(2.85, 1.82) + 0.34;

  return (
    <group position={[0.45, 0, -2.9]}>
      {/* Stone foundation base */}
      <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
        <boxGeometry args={[5.12, 0.48, 3.22]} />
        <meshLambertMaterial color="#8d6b4c" flatShading />
      </mesh>

      {/* Main yellow clapboard house body */}
      <mesh position={[0, 1.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[5.0, 2.24, 3.1]} />
        <meshLambertMaterial map={resources.sidingTex} flatShading />
      </mesh>

      {/* Gable triangles (front & back yellow clapboard wood) */}
      <mesh geometry={resources.gableGeom} position={[0, 2.7, 0]} castShadow receiveShadow>
        <meshLambertMaterial color="#f4d46e" flatShading />
      </mesh>

      {/* White vertical corner trim boards */}
      {[
        [-2.5, 1.6, 1.54],
        [2.5, 1.6, 1.54],
        [-2.5, 1.6, -1.54],
        [2.5, 1.6, -1.54],
      ].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} castShadow>
          <boxGeometry args={[0.14, 2.3, 0.14]} />
          <meshLambertMaterial color="#f6eedc" flatShading />
        </mesh>
      ))}

      {/* Checkered terracotta pitched roof — left and right slopes */}
      <group position={[0, 4.46, 0.12]}>
        {/* Left roof slope */}
        <mesh
          position={[-1.46, -0.92, 0]}
          rotation={[0, 0, slopeAngle]}
          castShadow
          receiveShadow>
          <boxGeometry args={[slopeLen, 0.18, 4.35]} />
          <meshLambertMaterial map={resources.roofTex} flatShading />
        </mesh>

        {/* Right roof slope */}
        <mesh
          position={[1.46, -0.92, 0]}
          rotation={[0, 0, -slopeAngle]}
          castShadow
          receiveShadow>
          <boxGeometry args={[slopeLen, 0.18, 4.35]} />
          <meshLambertMaterial map={resources.roofTex} flatShading />
        </mesh>

        {/* Ridge cap beam */}
        <mesh position={[0, -0.02, 0]} castShadow>
          <boxGeometry args={[0.26, 0.16, 4.38]} />
          <meshLambertMaterial color="#ad5544" flatShading />
        </mesh>

        {/* Front cream gable fascia boards (V-shaped eaves trim) */}
        <mesh position={[-1.46, -1.03, 2.15]} rotation={[0, 0, slopeAngle]}>
          <boxGeometry args={[slopeLen, 0.16, 0.12]} />
          <meshLambertMaterial color="#f7efde" flatShading />
        </mesh>
        <mesh position={[1.46, -1.03, 2.15]} rotation={[0, 0, -slopeAngle]}>
          <boxGeometry args={[slopeLen, 0.16, 0.12]} />
          <meshLambertMaterial color="#f7efde" flatShading />
        </mesh>

        {/* Back cream gable fascia boards */}
        <mesh position={[-1.46, -1.03, -2.15]} rotation={[0, 0, slopeAngle]}>
          <boxGeometry args={[slopeLen, 0.16, 0.12]} />
          <meshLambertMaterial color="#f7efde" flatShading />
        </mesh>
        <mesh position={[1.46, -1.03, -2.15]} rotation={[0, 0, -slopeAngle]}>
          <boxGeometry args={[slopeLen, 0.16, 0.12]} />
          <meshLambertMaterial color="#f7efde" flatShading />
        </mesh>
      </group>

      {/* Cozy brick chimney on back-left roof slope */}
      <group position={[-1.45, 4.1, -0.75]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.58, 1.2, 0.58]} />
          <meshLambertMaterial color="#b35c47" flatShading />
        </mesh>
        <mesh position={[0, 0.64, 0]} castShadow>
          <boxGeometry args={[0.68, 0.14, 0.68]} />
          <meshLambertMaterial color="#8f4332" flatShading />
        </mesh>
      </group>

      {/* ================= FRONT WALL DETAILS (z = +1.55) ================= */}

      {/* Front window with 4 blue panes & olive-green shutters (left of door) */}
      <group position={[-1.25, 1.72, 1.56]}>
        {/* Outer white frame */}
        <mesh castShadow>
          <boxGeometry args={[0.92, 0.96, 0.12]} />
          <meshLambertMaterial color="#f7efde" flatShading />
        </mesh>
        {/* Blue glass pane */}
        <mesh position={[0, 0, 0.04]}>
          <boxGeometry args={[0.74, 0.78, 0.06]} />
          <meshLambertMaterial color="#9eb4e8" flatShading />
        </mesh>
        {/* Cross mullions */}
        <mesh position={[0, 0, 0.08]}>
          <boxGeometry args={[0.07, 0.8, 0.05]} />
          <meshLambertMaterial color="#f7efde" flatShading />
        </mesh>
        <mesh position={[0, 0, 0.08]}>
          <boxGeometry args={[0.76, 0.07, 0.05]} />
          <meshLambertMaterial color="#f7efde" flatShading />
        </mesh>
        {/* Windowsill */}
        <mesh position={[0, -0.51, 0.08]} castShadow>
          <boxGeometry args={[1.04, 0.1, 0.2]} />
          <meshLambertMaterial color="#f2e6cf" flatShading />
        </mesh>
        {/* Olive-green wooden shutters */}
        <mesh position={[-0.64, 0, 0.05]} castShadow>
          <boxGeometry args={[0.32, 0.96, 0.08]} />
          <meshLambertMaterial color="#5f7b44" flatShading />
        </mesh>
        <mesh position={[0.64, 0, 0.05]} castShadow>
          <boxGeometry args={[0.32, 0.96, 0.08]} />
          <meshLambertMaterial color="#5f7b44" flatShading />
        </mesh>
      </group>

      {/* Red wooden front door with 4 upper panes & gold doorknob */}
      <group position={[0.35, 1.44, 1.56]}>
        {/* Cream door frame */}
        <mesh castShadow>
          <boxGeometry args={[1.18, 1.88, 0.12]} />
          <meshLambertMaterial color="#f7efde" flatShading />
        </mesh>
        {/* Red door panel */}
        <mesh position={[0, -0.04, 0.05]} castShadow>
          <boxGeometry args={[0.96, 1.74, 0.09]} />
          <meshLambertMaterial color="#ad4235" flatShading />
        </mesh>
        {/* Upper 4-pane window inset */}
        <mesh position={[0, 0.36, 0.09]}>
          <boxGeometry args={[0.62, 0.56, 0.04]} />
          <meshLambertMaterial color="#91a8d8" flatShading />
        </mesh>
        <mesh position={[0, 0.36, 0.11]}>
          <boxGeometry args={[0.06, 0.58, 0.03]} />
          <meshLambertMaterial color="#ad4235" flatShading />
        </mesh>
        <mesh position={[0, 0.36, 0.11]}>
          <boxGeometry args={[0.64, 0.06, 0.03]} />
          <meshLambertMaterial color="#ad4235" flatShading />
        </mesh>
        {/* Lower recessed decorative panel */}
        <mesh position={[0, -0.44, 0.09]}>
          <boxGeometry args={[0.66, 0.54, 0.03]} />
          <meshLambertMaterial color="#96362b" flatShading />
        </mesh>
        {/* Golden doorknob */}
        <mesh position={[0.34, -0.06, 0.13]} castShadow>
          <dodecahedronGeometry args={[0.075, 0]} />
          <meshLambertMaterial color="#f5cf5b" flatShading />
        </mesh>
      </group>

      {/* Glowing black wall lantern right of front door */}
      <group position={[1.42, 2.02, 1.68]}>
        {/* Iron bracket */}
        <mesh position={[0, 0.08, -0.08]}>
          <boxGeometry args={[0.08, 0.24, 0.18]} />
          <meshLambertMaterial color="#2b2a2f" flatShading />
        </mesh>
        {/* Lantern cap */}
        <mesh position={[0, 0.22, 0.03]} castShadow>
          <coneGeometry args={[0.18, 0.16, 4]} />
          <meshLambertMaterial color="#2b2a2f" flatShading />
        </mesh>
        {/* Warm glowing glass */}
        <mesh position={[0, 0.02, 0.03]}>
          <boxGeometry args={[0.2, 0.28, 0.2]} />
          <meshBasicMaterial color="#fff0a6" />
        </mesh>
        {/* Lantern bottom trim */}
        <mesh position={[0, -0.14, 0.03]}>
          <boxGeometry args={[0.22, 0.06, 0.22]} />
          <meshLambertMaterial color="#2b2a2f" flatShading />
        </mesh>
        <pointLight color="#ffd788" intensity={0.85} distance={4.2} decay={2} />
      </group>

      {/* Side & back windows so 360° camera rotation shows a complete cozy house */}
      <group position={[-2.51, 1.72, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh>
          <boxGeometry args={[0.92, 0.9, 0.1]} />
          <meshLambertMaterial color="#f7efde" flatShading />
        </mesh>
        <mesh position={[0, 0, 0.04]}>
          <boxGeometry args={[0.74, 0.72, 0.06]} />
          <meshLambertMaterial color="#9eb4e8" flatShading />
        </mesh>
      </group>
      <group position={[2.51, 1.72, 0]} rotation={[0, Math.PI / 2, 0]}>
        <mesh>
          <boxGeometry args={[0.92, 0.9, 0.1]} />
          <meshLambertMaterial color="#f7efde" flatShading />
        </mesh>
        <mesh position={[0, 0, 0.04]}>
          <boxGeometry args={[0.74, 0.72, 0.06]} />
          <meshLambertMaterial color="#9eb4e8" flatShading />
        </mesh>
      </group>
      <group position={[0, 1.72, -1.56]} rotation={[0, Math.PI, 0]}>
        <mesh>
          <boxGeometry args={[1.15, 0.9, 0.1]} />
          <meshLambertMaterial color="#f7efde" flatShading />
        </mesh>
        <mesh position={[0, 0, 0.04]}>
          <boxGeometry args={[0.96, 0.72, 0.06]} />
          <meshLambertMaterial color="#9eb4e8" flatShading />
        </mesh>
      </group>

      {/* ================= FRONT WOODEN PORCH ================= */}
      <group position={[0, 0, 2.15]}>
        {/* Porch dark-wood under-skirt */}
        <mesh position={[0, 0.23, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.68, 0.46, 1.32]} />
          <meshLambertMaterial color="#875434" flatShading />
        </mesh>
        {/* Porch plank deck surface */}
        <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.86, 0.12, 1.44]} />
          <meshLambertMaterial map={resources.porchWoodTex} flatShading />
        </mesh>

        {/* 3 wide wooden porch steps leading down to the stepping stones */}
        <mesh position={[0.02, 0.36, 0.86]} castShadow receiveShadow>
          <boxGeometry args={[1.64, 0.16, 0.36]} />
          <meshLambertMaterial map={resources.porchWoodTex} flatShading />
        </mesh>
        <mesh position={[0.02, 0.21, 1.1]} castShadow receiveShadow>
          <boxGeometry args={[1.72, 0.16, 0.36]} />
          <meshLambertMaterial map={resources.porchWoodTex} flatShading />
        </mesh>
        <mesh position={[0.02, 0.07, 1.34]} castShadow receiveShadow>
          <boxGeometry args={[1.8, 0.14, 0.36]} />
          <meshLambertMaterial map={resources.porchWoodTex} flatShading />
        </mesh>

        {/* Left porch railing & posts */}
        <group position={[-2.3, 0.56, 0]}>
          {/* Front-left corner post */}
          <mesh position={[0, 0.42, 0.62]} castShadow>
            <boxGeometry args={[0.14, 0.88, 0.14]} />
            <meshLambertMaterial color="#b97b43" flatShading />
          </mesh>
          {/* Inner stair-side post */}
          <mesh position={[1.18, 0.42, 0.62]} castShadow>
            <boxGeometry args={[0.14, 0.88, 0.14]} />
            <meshLambertMaterial color="#b97b43" flatShading />
          </mesh>
          {/* Top front handrail */}
          <mesh position={[0.59, 0.78, 0.62]} castShadow>
            <boxGeometry args={[1.28, 0.09, 0.11]} />
            <meshLambertMaterial color="#c98b4e" flatShading />
          </mesh>
          {/* Bottom front rail */}
          <mesh position={[0.59, 0.16, 0.62]} castShadow>
            <boxGeometry args={[1.2, 0.07, 0.08]} />
            <meshLambertMaterial color="#b3763f" flatShading />
          </mesh>
          {/* Front vertical pickets */}
          {[0.24, 0.48, 0.72, 0.96].map((px, i) => (
            <mesh key={i} position={[px, 0.46, 0.62]} castShadow>
              <boxGeometry args={[0.07, 0.62, 0.07]} />
              <meshLambertMaterial color="#ba7c44" flatShading />
            </mesh>
          ))}
          {/* Side railing going back to house wall */}
          <mesh position={[0, 0.78, 0.04]} castShadow>
            <boxGeometry args={[0.11, 0.09, 1.24]} />
            <meshLambertMaterial color="#c98b4e" flatShading />
          </mesh>
          {[-0.36, -0.06, 0.24].map((pz, i) => (
            <mesh key={i} position={[0, 0.46, pz]} castShadow>
              <boxGeometry args={[0.07, 0.62, 0.07]} />
              <meshLambertMaterial color="#ba7c44" flatShading />
            </mesh>
          ))}
        </group>

        {/* Woven straw doormat in front of red door */}
        <mesh position={[0.35, 0.58, 0.16]} receiveShadow>
          <boxGeometry args={[0.96, 0.04, 0.56]} />
          <meshLambertMaterial map={resources.doormatTex} flatShading />
        </mesh>

        {/* Potted white daisy plant on left side of porch */}
        <group position={[-0.82, 0.56, 0.15]}>
          <mesh position={[0, 0.18, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.15, 0.36, 7]} />
            <meshLambertMaterial color="#c46c3d" flatShading />
          </mesh>
          <mesh position={[0, 0.35, 0]} castShadow>
            <cylinderGeometry args={[0.25, 0.23, 0.07, 7]} />
            <meshLambertMaterial color="#d27a48" flatShading />
          </mesh>
          <mesh geometry={resources.bushGeom} position={[0, 0.48, 0]} castShadow>
            <meshLambertMaterial vertexColors flatShading />
          </mesh>
          {[
            [-0.1, 0.68, 0.08],
            [0.11, 0.72, 0.04],
            [0.0, 0.76, -0.09],
            [-0.08, 0.63, -0.06],
          ].map(([fx, fy, fz], i) => (
            <group key={i} position={[fx, fy, fz]}>
              <mesh>
                <dodecahedronGeometry args={[0.075, 0]} />
                <meshLambertMaterial color="#fff9ee" flatShading />
              </mesh>
              <mesh position={[0, 0.03, 0.02]}>
                <dodecahedronGeometry args={[0.035, 0]} />
                <meshLambertMaterial color="#f5cb42" flatShading />
              </mesh>
            </group>
          ))}
        </group>

        {/* Rustic wooden porch bench with red-and-white checkered cushion (right side) */}
        <group position={[1.68, 0.56, -0.08]}>
          {/* Bench seat */}
          <mesh position={[0, 0.34, 0.04]} castShadow receiveShadow>
            <boxGeometry args={[1.18, 0.09, 0.52]} />
            <meshLambertMaterial color="#a66838" flatShading />
          </mesh>
          {/* Bench backrest */}
          <mesh position={[0, 0.66, -0.18]} rotation={[-0.12, 0, 0]} castShadow>
            <boxGeometry args={[1.18, 0.46, 0.08]} />
            <meshLambertMaterial color="#9b5f33" flatShading />
          </mesh>
          {/* 4 bench legs */}
          {[
            [-0.5, 0.17, 0.22],
            [0.5, 0.17, 0.22],
            [-0.5, 0.17, -0.15],
            [0.5, 0.17, -0.15],
          ].map(([lx, ly, lz], i) => (
            <mesh key={i} position={[lx, ly, lz]} castShadow>
              <boxGeometry args={[0.09, 0.34, 0.09]} />
              <meshLambertMaterial color="#875029" flatShading />
            </mesh>
          ))}
          {/* Red-and-white gingham checkered pillow resting on bench */}
          <mesh position={[0.02, 0.58, -0.02]} rotation={[-0.22, 0.05, 0]} castShadow>
            <boxGeometry args={[0.64, 0.4, 0.17]} />
            <meshLambertMaterial map={resources.ginghamTex} flatShading />
          </mesh>
        </group>

        {/* Silver/metal watering can resting on the porch deck near the bench */}
        <group position={[1.55, 0.56, 0.46]} rotation={[0, -0.7, 0]}>
          {/* Can body */}
          <mesh position={[0, 0.17, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.16, 0.32, 7]} />
            <meshLambertMaterial color="#b4bcc9" flatShading />
          </mesh>
          {/* Spout */}
          <mesh position={[-0.2, 0.2, 0]} rotation={[0, 0, 0.85]} castShadow>
            <cylinderGeometry args={[0.03, 0.05, 0.32, 6]} />
            <meshLambertMaterial color="#9fa8b7" flatShading />
          </mesh>
          {/* Rose nozzle */}
          <mesh position={[-0.34, 0.3, 0]} rotation={[0, 0, 0.85]} castShadow>
            <cylinderGeometry args={[0.065, 0.03, 0.07, 6]} />
            <meshLambertMaterial color="#c9d0dc" flatShading />
          </mesh>
          {/* Curved handle */}
          <mesh position={[0.13, 0.24, 0]} rotation={[0, 0, -0.25]} castShadow>
            <torusGeometry args={[0.11, 0.024, 5, 8, Math.PI * 1.4]} />
            <meshLambertMaterial color="#9fa8b7" flatShading />
          </mesh>
        </group>
      </group>
    </group>
  );
}
