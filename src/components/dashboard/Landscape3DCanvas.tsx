import React from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { DisplayUnit } from '../../types/filing';
import { formatIndianCurrency } from '../../utils/format';
import type { LandscapeBarItem } from '../../utils/landscapeScale';

export interface HoveredBarInfo {
  item: LandscapeBarItem;
  x: number;
  y: number;
}

interface Landscape3DCanvasProps {
  items: LandscapeBarItem[];
  displayUnit: DisplayUnit;
  isDark: boolean;
  reducedMotion: boolean;
  resetSignal: number;
  onHoverChange: (info: HoveredBarInfo | null) => void;
  onSelectBar: (item: LandscapeBarItem) => void;
}

function makeTextSprite(
  text: string,
  opts: {
    bg: string;
    border: string;
    color: string;
    fontSize?: number;
    scaleX?: number;
    scaleY?: number;
  }
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const fontSize = opts.fontSize ?? 32;
  ctx.font = `700 ${fontSize}px "IBM Plex Mono", ui-monospace, monospace`;
  const metrics = ctx.measureText(text);
  const padX = 24;
  const padY = 14;
  canvas.width = Math.max(96, Math.ceil(metrics.width + padX * 2));
  canvas.height = Math.ceil(fontSize + padY * 2);

  // Rounded pill background
  const r = 14;
  const w = canvas.width;
  const h = canvas.height;
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.lineTo(w - r, 0);
  ctx.quadraticCurveTo(w, 0, w, r);
  ctx.lineTo(w, h - r);
  ctx.quadraticCurveTo(w, h, w - r, h);
  ctx.lineTo(r, h);
  ctx.quadraticCurveTo(0, h, 0, h - r);
  ctx.lineTo(0, r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.closePath();
  ctx.fillStyle = opts.bg;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = opts.border;
  ctx.stroke();

  ctx.font = `700 ${fontSize}px "IBM Plex Mono", ui-monospace, monospace`;
  ctx.fillStyle = opts.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + 1);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(material);
  const aspect = w / h;
  const sy = opts.scaleY ?? 0.36;
  sprite.scale.set(opts.scaleX ?? sy * aspect, sy, 1);
  sprite.renderOrder = 20;
  return sprite;
}

export const Landscape3DCanvas: React.FC<Landscape3DCanvasProps> = ({
  items,
  displayUnit,
  isDark,
  reducedMotion,
  resetSignal,
  onHoverChange,
  onSelectBar,
}) => {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const onHoverRef = React.useRef(onHoverChange);
  const onSelectRef = React.useRef(onSelectBar);
  onHoverRef.current = onHoverChange;
  onSelectRef.current = onSelectBar;

  // Store refs for smooth target-height animation without rebuilding the WebGL context
  const controlsRef = React.useRef<OrbitControls | null>(null);
  const cameraRef = React.useRef<THREE.PerspectiveCamera | null>(null);
  const defaultCamPosRef = React.useRef<THREE.Vector3>(new THREE.Vector3(0, 4.9, 13.5));

  // Reset camera when user clicks Reset View button
  React.useEffect(() => {
    if (resetSignal === 0) return;
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.copy(defaultCamPosRef.current);
      controlsRef.current.target.set(0, 1.4, 0);
      controlsRef.current.update();
    }
  }, [resetSignal]);

  React.useEffect(() => {
    const container = containerRef.current;
    if (!container || items.length === 0) return;

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(260, container.clientHeight);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(isDark ? 0x040d1a : 0xeaf2f9, 0.028);

    const spacing = Math.min(2.05, Math.max(1.25, 16.5 / Math.max(1, items.length)));
    const totalSpan = (items.length - 1) * spacing;
    const camZ = Math.max(10.5, Math.min(18, totalSpan * 0.92 + 5.6));

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    defaultCamPosRef.current = new THREE.Vector3(totalSpan * 0.04, 4.6, camZ);
    camera.position.copy(defaultCamPosRef.current);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isDark ? 1.15 : 1.05;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.target.set(0, 1.45, 0);
    controls.minDistance = 6.5;
    controls.maxDistance = 26;
    controls.minPolarAngle = Math.PI * 0.18;
    controls.maxPolarAngle = Math.PI * 0.62; // slight under-view allowed to inspect loss bars
    controls.enablePan = false;
    controls.update();
    controlsRef.current = controls;

    // Lighting — refined corporate cyan + warm amber fill
    const ambient = new THREE.AmbientLight(isDark ? 0x67e8f9 : 0xe2e8f0, isDark ? 0.55 : 1.15);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(isDark ? 0xa5f3fc : 0xffffff, isDark ? 1.4 : 1.5);
    keyLight.position.set(8, 12, 10);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(isDark ? 0x14b8a6 : 0x0d9488, isDark ? 1.1 : 0.7);
    rimLight.position.set(-10, 6, -8);
    scene.add(rimLight);

    const warmFill = new THREE.PointLight(0xfbbf24, isDark ? 0.85 : 0.4, 24);
    warmFill.position.set(6, 3.5, 6);
    scene.add(warmFill);

    // Ground Grid Floor at y = 0 (Zero baseline plane)
    const floorW = totalSpan + 7;
    const floorD = 12;
    const floorGeo = new THREE.PlaneGeometry(floorW, floorD);
    const floorMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x061529 : 0xdfe9f3,
      transparent: true,
      opacity: isDark ? 0.52 : 0.72,
      roughness: 0.35,
      metalness: 0.25,
      side: THREE.DoubleSide,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.02;
    scene.add(floorMesh);

    const gridHelper = new THREE.GridHelper(
      Math.max(20, Math.ceil(floorW + 4)),
      Math.max(20, Math.ceil(floorW + 4)),
      isDark ? 0x0e7490 : 0x94a3b8,
      isDark ? 0x0b2c44 : 0xcbd5e1
    );
    gridHelper.position.y = -0.015;
    (gridHelper.material as THREE.Material).transparent = true;
    (gridHelper.material as THREE.Material).opacity = isDark ? 0.42 : 0.45;
    scene.add(gridHelper);

    // Subtle luminous ₹0 baseline rail running across all pedestals
    const railGeo = new THREE.BoxGeometry(totalSpan + 2.6, 0.028, 0.05);
    const railMat = new THREE.MeshBasicMaterial({
      color: isDark ? 0x22d3ee : 0x0d9488,
      transparent: true,
      opacity: 0.65,
    });
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(0, 0.005, 0.75);
    scene.add(rail);

    // Distant ambient architectural silhouettes (pure atmospheric depth, far behind data bars)
    const skyGroup = new THREE.Group();
    const skyGeo = new THREE.BoxGeometry(1, 1, 1);
    const skyMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x071a30 : 0xcbd5e1,
      emissive: isDark ? 0x06283d : 0x000000,
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: isDark ? 0.28 : 0.16,
      roughness: 0.6,
    });
    for (let i = -9; i <= 9; i++) {
      const bH = 1.2 + Math.abs(Math.sin(i * 1.37)) * 3.8;
      const bW = 0.65 + Math.abs(Math.cos(i * 2.11)) * 0.65;
      const m = new THREE.Mesh(skyGeo, skyMat);
      m.scale.set(bW, bH, bW);
      m.position.set(i * 1.45, bH / 2 - 0.02, -4.6 - (Math.abs(i) % 3) * 0.8);
      skyGroup.add(m);
    }
    scene.add(skyGroup);

    // Interactive bar meshes & animation targets
    const interactiveMeshes: THREE.Mesh[] = [];
    const meshToItem = new Map<THREE.Mesh, LandscapeBarItem>();
    const animTargets: Array<{
      mesh: THREE.Mesh;
      edgeLine: THREE.LineSegments;
      targetH: number;
      currentH: number;
      isNegative: boolean;
      baseEmissive: number;
      labelSprite?: THREE.Sprite;
    }> = [];
    const beacons: THREE.Mesh[] = [];

    const unitGeo = new THREE.BoxGeometry(1, 1, 1);
    const unitEdgesGeo = new THREE.EdgesGeometry(unitGeo);
    const pedW = Math.min(1.42, spacing * 0.78);
    const pedGeo = new THREE.BoxGeometry(pedW, 0.1, 1.15);
    const pedEdgeGeo = new THREE.EdgesGeometry(pedGeo);

    items.forEach((item, idx) => {
      const x = idx * spacing - totalSpan / 2;
      const group = new THREE.Group();
      group.position.set(x, 0, 0);
      scene.add(group);

      // Pedestal base
      const pedColor = item.isMissing
        ? isDark ? 0x2b1220 : 0xfee2e2
        : item.isUnitFlagged
          ? isDark ? 0x332008 : 0xfef3c7
          : item.isLoss
            ? isDark ? 0x2a1020 : 0xfee2e2
            : isDark ? 0x0b223d : 0xdbeafe;

      const pedEdgeColor = item.isMissing
        ? 0xf43f5e
        : item.isUnitFlagged
          ? 0xf59e0b
          : item.isLoss
            ? 0xfb7185
            : item.hasRevised
              ? 0x2dd4bf
              : isDark ? 0x22d3ee : 0x0d9488;

      const pedMat = new THREE.MeshStandardMaterial({
        color: pedColor,
        transparent: true,
        opacity: item.isMissing ? 0.35 : isDark ? 0.78 : 0.85,
        roughness: 0.3,
        metalness: 0.3,
      });
      const ped = new THREE.Mesh(pedGeo, pedMat);
      ped.position.y = -0.06;
      group.add(ped);

      const pedEdges = new THREE.LineSegments(
        pedEdgeGeo,
        new THREE.LineBasicMaterial({
          color: pedEdgeColor,
          transparent: true,
          opacity: item.isMissing ? 0.65 : 0.85,
        })
      );
      pedEdges.position.y = -0.06;
      group.add(pedEdges);

      // FY Pill Label below pedestal front
      const fySprite = makeTextSprite(`FY ${item.shortFy}`, {
        bg: isDark ? 'rgba(5, 16, 32, 0.88)' : 'rgba(255, 255, 255, 0.92)',
        border: item.isMissing
          ? 'rgba(244, 63, 94, 0.85)'
          : item.isUnitFlagged
            ? 'rgba(245, 158, 11, 0.9)'
            : item.isLoss
              ? 'rgba(251, 113, 133, 0.85)'
              : isDark
                ? 'rgba(34, 211, 238, 0.45)'
                : 'rgba(13, 148, 136, 0.5)',
        color: item.isMissing
          ? isDark ? '#FDA4AF' : '#BE123C'
          : isDark ? '#E2E8F0' : '#0B1F3A',
        fontSize: 28,
        scaleY: 0.28,
      });
      fySprite.position.set(0, -0.02, 0.98);
      group.add(fySprite);

      // Missing FY: show "No Filing" sprite and wireframe box only — NEVER fabricate bars
      if (item.isMissing) {
        const missSprite = makeTextSprite('No Filing', {
          bg: isDark ? 'rgba(60, 12, 24, 0.88)' : 'rgba(255, 241, 242, 0.95)',
          border: 'rgba(244, 63, 94, 0.85)',
          color: isDark ? '#FDA4AF' : '#BE123C',
          fontSize: 26,
          scaleY: 0.28,
        });
        missSprite.position.set(0, 0.55, 0);
        group.add(missSprite);
        return;
      }

      const barW = Math.min(0.46, pedW * 0.34);
      const barD = 0.44;
      const offsetX = barW * 0.62;

      // REVENUE BAR (cyan/teal)
      if (item.revenueHeight > 0) {
        const revColor = item.isUnitFlagged ? 0xf59e0b : isDark ? 0x06b6d4 : 0x0b3a5b;
        const revEmissive = item.isUnitFlagged ? 0xd97706 : isDark ? 0x0891b2 : 0x0d9488;
        const revMat = new THREE.MeshStandardMaterial({
          color: revColor,
          emissive: revEmissive,
          emissiveIntensity: isDark ? 0.52 : 0.16,
          transparent: true,
          opacity: item.isWhatIfApplied ? 0.65 : isDark ? 0.88 : 0.92,
          roughness: 0.22,
          metalness: 0.28,
        });
        const revMesh = new THREE.Mesh(unitGeo, revMat);
        const startH = reducedMotion ? item.revenueHeight : 0.02;
        revMesh.scale.set(barW, startH, barD);
        revMesh.position.set(-offsetX, startH / 2, 0);
        group.add(revMesh);
        interactiveMeshes.push(revMesh);
        meshToItem.set(revMesh, item);

        const revEdges = new THREE.LineSegments(
          unitEdgesGeo,
          new THREE.LineBasicMaterial({
            color: item.isUnitFlagged ? 0xfcd34d : isDark ? 0x67e8f9 : 0x2dd4bf,
            transparent: true,
            opacity: 0.9,
          })
        );
        revEdges.scale.set(barW * 1.005, startH, barD * 1.005);
        revEdges.position.copy(revMesh.position);
        group.add(revEdges);

        // Compact value label floating above revenue tower
        const revLabel = makeTextSprite(
          formatIndianCurrency(item.revenueInr, displayUnit, { decimals: displayUnit === 'crores' ? 1 : 0 }),
          {
            bg: isDark ? 'rgba(4, 18, 34, 0.9)' : 'rgba(255, 255, 255, 0.94)',
            border: item.isUnitFlagged
              ? 'rgba(245, 158, 11, 0.9)'
              : isDark
                ? 'rgba(34, 211, 238, 0.7)'
                : 'rgba(13, 148, 136, 0.65)',
            color: item.isUnitFlagged
              ? isDark ? '#FDE68A' : '#92400E'
              : isDark ? '#67E8F9' : '#0B1F3A',
            fontSize: 25,
            scaleY: 0.27,
          }
        );
        revLabel.position.set(-offsetX, item.revenueHeight + 0.34, 0);
        group.add(revLabel);

        animTargets.push({
          mesh: revMesh,
          edgeLine: revEdges,
          targetH: item.revenueHeight,
          currentH: startH,
          isNegative: false,
          baseEmissive: isDark ? 0.52 : 0.16,
          labelSprite: revLabel,
        });
      }

      // PROFIT / LOSS BAR (amber-gold above baseline, crimson-rose below baseline!)
      if (item.profitHeight !== 0) {
        const isNeg = item.profitHeight < 0;
        const absH = Math.abs(item.profitHeight);
        const profColor = isNeg ? 0xf43f5e : item.isUnitFlagged ? 0xfbbf24 : 0xf59e0b;
        const profEmissive = isNeg ? 0xe11d48 : 0xd97706;
        const profMat = new THREE.MeshStandardMaterial({
          color: profColor,
          emissive: profEmissive,
          emissiveIntensity: isDark ? 0.55 : 0.18,
          transparent: true,
          opacity: item.isWhatIfApplied ? 0.68 : isDark ? 0.9 : 0.95,
          roughness: 0.24,
          metalness: 0.32,
        });
        const profMesh = new THREE.Mesh(unitGeo, profMat);
        const startH = reducedMotion ? absH : 0.02;
        profMesh.scale.set(barW, startH, barD);
        profMesh.position.set(offsetX, isNeg ? -startH / 2 - 0.1 : startH / 2, 0);
        group.add(profMesh);
        interactiveMeshes.push(profMesh);
        meshToItem.set(profMesh, item);

        const profEdges = new THREE.LineSegments(
          unitEdgesGeo,
          new THREE.LineBasicMaterial({
            color: isNeg ? 0xfda4af : 0xfde68a,
            transparent: true,
            opacity: 0.9,
          })
        );
        profEdges.scale.set(barW * 1.005, startH, barD * 1.005);
        profEdges.position.copy(profMesh.position);
        group.add(profEdges);

        animTargets.push({
          mesh: profMesh,
          edgeLine: profEdges,
          targetH: absH,
          currentH: startH,
          isNegative: isNeg,
          baseEmissive: isDark ? 0.55 : 0.18,
        });
      }

      // Anomaly warning diamond beacon above suspected unit-error FY
      if (item.isUnitFlagged) {
        const beaconGeo = new THREE.OctahedronGeometry(0.18, 0);
        const beaconMat = new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.95,
          roughness: 0.2,
          metalness: 0.5,
        });
        const beacon = new THREE.Mesh(beaconGeo, beaconMat);
        beacon.position.set(0, Math.max(1.25, item.revenueHeight + 0.85), 0);
        beacon.userData.baseY = beacon.position.y;
        group.add(beacon);
        beacons.push(beacon);
      }
    });

    // Pointer hover / click raycasting
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let hoveredMesh: THREE.Mesh | null = null;
    let pointerDownPos = { x: 0, y: 0 };

    const clearHover = () => {
      if (hoveredMesh) {
        const mat = hoveredMesh.material as THREE.MeshStandardMaterial;
        const t = animTargets.find((a) => a.mesh === hoveredMesh);
        mat.emissiveIntensity = t?.baseEmissive ?? 0.4;
        hoveredMesh = null;
        renderer.domElement.style.cursor = 'grab';
      }
      onHoverRef.current(null);
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length > 0) {
        const hitMesh = hits[0].object as THREE.Mesh;
        if (hoveredMesh !== hitMesh) {
          clearHover();
          hoveredMesh = hitMesh;
          const mat = hitMesh.material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity = 1.15;
          renderer.domElement.style.cursor = 'pointer';
        }
        const item = meshToItem.get(hitMesh);
        if (item) {
          onHoverRef.current({
            item,
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
          });
        }
      } else {
        clearHover();
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 5) return; // Ignore drags
      if (hoveredMesh) {
        const item = meshToItem.get(hoveredMesh);
        if (item && item.row.activeFiling) {
          onSelectRef.current(item);
        }
      }
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointerleave', clearHover);

    // ResizeObserver for crisp responsive resizing
    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(280, container.clientWidth);
      const h = Math.max(240, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // Animation loop
    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      for (const t of animTargets) {
        if (!reducedMotion && Math.abs(t.targetH - t.currentH) > 0.002) {
          t.currentH += (t.targetH - t.currentH) * 0.12;
          t.mesh.scale.y = t.currentH;
          t.edgeLine.scale.y = t.currentH;
          const yPos = t.isNegative ? -t.currentH / 2 - 0.1 : t.currentH / 2;
          t.mesh.position.y = yPos;
          t.edgeLine.position.y = yPos;
          if (t.labelSprite) {
            t.labelSprite.position.y = t.currentH + 0.34;
          }
        }
      }

      if (!reducedMotion) {
        for (const b of beacons) {
          b.rotation.y = elapsed * 1.1;
          b.position.y = (b.userData.baseY as number) + Math.sin(elapsed * 2.2) * 0.08;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointerleave', clearHover);
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          obj.geometry?.dispose();
          const m = obj.material;
          if (Array.isArray(m)) m.forEach((mat) => mat.dispose());
          else m?.dispose();
        } else if (obj instanceof THREE.Sprite) {
          obj.material.map?.dispose();
          obj.material.dispose();
        }
      });
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [items, displayUnit, isDark, reducedMotion]);

  return <div ref={containerRef} className="w-full h-full touch-none select-none" />;
};

export default Landscape3DCanvas;
