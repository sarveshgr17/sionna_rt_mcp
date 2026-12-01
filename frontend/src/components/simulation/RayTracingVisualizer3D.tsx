import React, { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Grid, RefreshCw, Maximize2, Crosshair } from "lucide-react";
import { useSceneGeometry } from "@/hooks/useMcp";
import { SceneMesh } from "@/types/mcp";

interface RayTracingVisualizer3DProps {
  txPosition: [number, number, number];
  rxPosition: [number, number, number];
  paths?: Array<{
    interaction_type: string;
    path_distance: number;
    delay_ns: number;
    path_gain_db: number;
  }>;
  sceneName?: string;
}

// Coordinate mapping: Sionna RT [X, Y, Z] (Z=Up, Y=North) -> Three.js [X, Z, -Y] (Y=Up, -Z=North)
const toThree = (p: [number, number, number]): THREE.Vector3 => {
  return new THREE.Vector3(p[0], p[2], -p[1]);
};

// ITU-R P.2040 Material Color & PBR Properties
const ITU_PALETTE: Record<
  string,
  { color: number; roughness: number; metalness: number; opacity?: number }
> = {
  marble: { color: 0xd4c8b8, roughness: 0.45, metalness: 0.1 },
  metal: { color: 0x64748b, roughness: 0.3, metalness: 0.75 },
  concrete: { color: 0x5a6978, roughness: 0.85, metalness: 0.05 },
  brick: { color: 0xba5338, roughness: 0.8, metalness: 0.05 },
  glass: { color: 0x38bdf8, roughness: 0.1, metalness: 0.9, opacity: 0.65 },
  wood: { color: 0x92400e, roughness: 0.8, metalness: 0.05 },
  "itu-radio-material": { color: 0x475569, roughness: 0.5, metalness: 0.3 },
  "reflector-mat": { color: 0x38bdf8, roughness: 0.2, metalness: 0.8 },
};

function disposeObject3D(obj: THREE.Object3D) {
  if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.LineSegments) {
    obj.geometry?.dispose();
    if (Array.isArray(obj.material)) {
      obj.material.forEach((m) => m.dispose());
    } else {
      obj.material?.dispose();
    }
  }
}

export function RayTracingVisualizer3D({
  txPosition,
  rxPosition,
  paths = [],
  sceneName = "munich",
}: RayTracingVisualizer3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [viewMode, setViewMode] = useState<"focus" | "fit_scene" | "top" | "side">("focus");

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const gridHelperRef = useRef<THREE.GridHelper | null>(null);

  const geometryGroupRef = useRef<THREE.Group>(new THREE.Group());
  const markersGroupRef = useRef<THREE.Group>(new THREE.Group());

  // Latest positions ref for initial framing without rebuilding geometry
  const latestPosRef = useRef({ txPosition, rxPosition });
  latestPosRef.current = { txPosition, rxPosition };

  const { data: geomData, isLoading: geomLoading } = useSceneGeometry(sceneName);

  // 1. One-time Setup: Scene, Camera, Renderer, Controls, Lighting
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 600;
    const height = container.clientHeight || 380;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#0B1120");
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.5, 8000);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = false;
    container.replaceChildren(renderer.domElement);
    rendererRef.current = renderer;

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xe2e8f0, 0x1e293b, 0.7);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff7ed, 1.25);
    sunLight.position.set(300, 600, 300);
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight(0x94a3b8, 0.5);
    fillLight.position.set(-300, 200, -300);
    scene.add(fillLight);

    const geomGroup = geometryGroupRef.current;
    const markGroup = markersGroupRef.current;
    geomGroup.clear();
    markGroup.clear();
    scene.add(geomGroup);
    scene.add(markGroup);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.screenSpacePanning = true;
    controls.maxDistance = 5000;
    controls.minDistance = 2;
    controlsRef.current = controls;

    let animId: number;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!mountRef.current) return;
      const newWidth = mountRef.current.clientWidth || 600;
      const newHeight = mountRef.current.clientHeight || 380;
      camera.aspect = newWidth / newHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(newWidth, newHeight);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  // 2. Camera Positioning Logic
  const setCameraPosition = useCallback(
    (mode: "focus" | "fit_scene" | "top" | "side") => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;

      const threeTx = toThree(latestPosRef.current.txPosition);
      const threeRx = toThree(latestPosRef.current.rxPosition);
      const midX = (threeTx.x + threeRx.x) / 2;
      const midY = (threeTx.y + threeRx.y) / 2;
      const midZ = (threeTx.z + threeRx.z) / 2;
      const span = Math.max(threeTx.distanceTo(threeRx), 40);

      if (mode === "focus") {
        const camElevation = Math.max(threeTx.y + 70, midY + span * 0.9, 90);
        const camDist = span * 1.35;
        camera.position.set(midX + camDist * 0.85, camElevation, midZ + camDist * 0.85);
        controls.target.set(midX, midY, midZ);
      } else if (mode === "fit_scene") {
        if (geomData?.bbox) {
          const bMin = geomData.bbox.min;
          const bMax = geomData.bbox.max;
          const centerX = (bMin[0] + bMax[0]) / 2;
          const centerY = (bMin[1] + bMax[1]) / 2;
          const centerZ = (bMin[2] + bMax[2]) / 2;
          const sizeX = Math.abs(bMax[0] - bMin[0]);
          const sizeZ = Math.abs(bMax[2] - bMin[2]);
          const maxExtent = Math.max(sizeX, sizeZ, 120);

          camera.position.set(
            centerX + maxExtent * 0.9,
            centerY + maxExtent * 0.85,
            centerZ + maxExtent * 0.9
          );
          controls.target.set(centerX, centerY, centerZ);
        } else {
          camera.position.set(midX + span * 2.5, midY + span * 2.0, midZ + span * 2.5);
          controls.target.set(midX, midY, midZ);
        }
      } else if (mode === "top") {
        const topHeight = Math.max(threeTx.y + 120, span * 2.2, 180);
        camera.position.set(midX, topHeight, midZ);
        controls.target.set(midX, 0, midZ);
      } else if (mode === "side") {
        const sideDist = Math.max(span * 2.0, 100);
        camera.position.set(midX + sideDist, Math.max(threeTx.y + 20, 30), midZ);
        controls.target.set(midX, midY, midZ);
      }

      controls.update();
      setViewMode(mode);
    },
    [geomData]
  );

  // 3. Build 3D Scene Geometry ONLY when sceneName or geomData changes
  useEffect(() => {
    const group = geometryGroupRef.current;
    const scene = sceneRef.current;
    if (!group || !scene) return;

    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      disposeObject3D(child);
    }

    if (gridHelperRef.current) {
      scene.remove(gridHelperRef.current);
      gridHelperRef.current.dispose();
      gridHelperRef.current = null;
    }

    const threeTx = toThree(latestPosRef.current.txPosition);
    const threeRx = toThree(latestPosRef.current.rxPosition);
    const midX = (threeTx.x + threeRx.x) / 2;
    const midZ = (threeTx.z + threeRx.z) / 2;
    const span = Math.max(threeTx.distanceTo(threeRx), 40);

    const gridSize = geomData?.bbox
      ? Math.max(
          160,
          Math.ceil(
            (Math.max(
              Math.abs(geomData.bbox.max[0] - geomData.bbox.min[0]),
              Math.abs(geomData.bbox.max[2] - geomData.bbox.min[2])
            ) *
              0.75) /
              20
          ) * 20
        )
      : Math.max(120, Math.ceil((span * 3) / 10) * 10);

    const grid = new THREE.GridHelper(
      gridSize,
      Math.min(80, Math.max(20, Math.floor(gridSize / 10))),
      0x334155,  // cool slate major lines
      0x1E293B   // dark navy minor lines
    );
    grid.position.set(midX, 0.05, midZ);
    grid.visible = showGrid;
    scene.add(grid);
    gridHelperRef.current = grid;

    if (geomData?.meshes && geomData.meshes.length > 0) {
      geomData.meshes.forEach((m: SceneMesh) => {
        if (!m.vertices || m.vertices.length === 0) return;

        const geom = new THREE.BufferGeometry();
        geom.setAttribute("position", new THREE.BufferAttribute(new Float32Array(m.vertices), 3));
        if (m.faces && m.faces.length > 0) {
          geom.setIndex(m.faces);
        }
        geom.computeVertexNormals();

        const isGround =
          m.name.toLowerCase().includes("ground") ||
          m.name.toLowerCase().includes("terrain") ||
          m.name.toLowerCase() === "floor";

        if (isGround) {
          const groundMat = new THREE.MeshStandardMaterial({
            color: 0x161e29,
            roughness: 0.95,
            metalness: 0.05,
            side: THREE.DoubleSide,
          });
          const mesh = new THREE.Mesh(geom, groundMat);
          mesh.position.y = -0.05;
          group.add(mesh);
        } else {
          const pal = ITU_PALETTE[m.material.toLowerCase()] || {
            color: 0x5a6978,
            roughness: 0.6,
            metalness: 0.25,
          };

          const buildingMat = new THREE.MeshStandardMaterial({
            color: pal.color,
            roughness: pal.roughness,
            metalness: pal.metalness,
            transparent: pal.opacity !== undefined,
            opacity: pal.opacity ?? 1.0,
            side: THREE.DoubleSide,
          });

          const mesh = new THREE.Mesh(geom, buildingMat);
          group.add(mesh);

          if (m.faces && m.faces.length < 18000) {
            const edges = new THREE.EdgesGeometry(geom, 28);
            const lineMat = new THREE.LineBasicMaterial({
              color: 0x94a3b8,
              transparent: true,
              opacity: 0.28,
            });
            group.add(new THREE.LineSegments(edges, lineMat));
          }
        }
      });
    }

    setCameraPosition("focus");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geomData, sceneName, setCameraPosition]);

  // 4. Toggle Grid Visibility without rebuilding meshes
  useEffect(() => {
    if (gridHelperRef.current) {
      gridHelperRef.current.visible = showGrid;
    }
  }, [showGrid]);

  // 5. Update TX/RX Markers & Propagation Paths
  useEffect(() => {
    const group = markersGroupRef.current;
    if (!group) return;

    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      disposeObject3D(child);
    }

    const threeTx = toThree(txPosition);
    const threeRx = toThree(rxPosition);
    const span = Math.max(threeTx.distanceTo(threeRx), 30);

    // TX Beacon — Navy-blue sphere (high contrast against dark buildings)
    const txRadius = Math.max(1.2, span * 0.022);
    const txGeom = new THREE.SphereGeometry(txRadius, 20, 20);
    const txMat = new THREE.MeshStandardMaterial({
      color: 0x3B66B0,     // luminous navy blue
      emissive: 0x1E3A6D,
      emissiveIntensity: 0.9,
    });
    const txMesh = new THREE.Mesh(txGeom, txMat);
    txMesh.position.copy(threeTx);
    group.add(txMesh);

    if (threeTx.y > 0.5) {
      const txStemGeom = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(threeTx.x, 0, threeTx.z),
        threeTx,
      ]);
      const txStemMat = new THREE.LineDashedMaterial({
        color: 0x3B66B0,   // navy blue stem
        dashSize: 1.0,
        gapSize: 0.6,
        transparent: true,
        opacity: 0.6,
      });
      const txStem = new THREE.Line(txStemGeom, txStemMat);
      txStem.computeLineDistances();
      group.add(txStem);
    }

    // RX Beacon (Cyan cube)
    const rxBoxSize = Math.max(1.5, span * 0.028);
    const rxGeom = new THREE.BoxGeometry(rxBoxSize, rxBoxSize, rxBoxSize);
    const rxMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      emissiveIntensity: 0.8,
    });
    const rxMesh = new THREE.Mesh(rxGeom, rxMat);
    rxMesh.position.copy(threeRx);
    group.add(rxMesh);

    if (threeRx.y > 0.5) {
      const rxStemGeom = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(threeRx.x, 0, threeRx.z),
        threeRx,
      ]);
      const rxStemMat = new THREE.LineDashedMaterial({
        color: 0x06b6d4,
        dashSize: 0.8,
        gapSize: 0.5,
        transparent: true,
        opacity: 0.6,
      });
      const rxStem = new THREE.Line(rxStemGeom, rxStemMat);
      rxStem.computeLineDistances();
      group.add(rxStem);
    }

    // LOS ray: navy-blue when paths resolved, dim slate otherwise
    const losGeom = new THREE.BufferGeometry().setFromPoints([threeTx, threeRx]);
    const losMat = new THREE.LineBasicMaterial({
      color: paths.length > 0 ? 0x2E58A6 : 0x475569,
      transparent: paths.length === 0,
      opacity: paths.length > 0 ? 1 : 0.4,
    });
    group.add(new THREE.Line(losGeom, losMat));

    // Secondary Multipath indicators (schematic arc for non-LOS paths)
    if (paths && paths.length > 1) {
      paths.slice(1, 5).forEach((_p, idx) => {
        const midPoint = new THREE.Vector3(
          (threeTx.x + threeRx.x) / 2 + (idx % 2 === 0 ? span * 0.3 : -span * 0.3),
          Math.max(threeTx.y, threeRx.y) * 0.65,
          (threeTx.z + threeRx.z) / 2 + (idx % 2 === 0 ? span * 0.22 : -span * 0.22)
        );
        const rayGeom = new THREE.BufferGeometry().setFromPoints([threeTx, midPoint, threeRx]);
        const rayMat = new THREE.LineDashedMaterial({
          color: idx === 0 ? 0x38bdf8 : 0x7DD3FC, // cyan / light-blue multipath
          dashSize: 1.2,
          gapSize: 0.8,
        });
        const rayLine = new THREE.Line(rayGeom, rayMat);
        rayLine.computeLineDistances();
        group.add(rayLine);
      });
    }
  }, [txPosition, rxPosition, paths]);

  return (
    <div className="rounded overflow-hidden border border-viewport-border bg-viewport-bg shadow-technical flex flex-col">
      {/* Viewport Toolbar */}
      <div className="px-3 py-2 bg-viewport-chrome border-b border-viewport-border flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
        <div className="flex items-center gap-2.5">
          <span className="font-medium text-viewport-text">3D Scene Viewport</span>
          {geomLoading ? (
            <span className="text-[11px] text-signal-amber inline-flex items-center gap-1">
              <RefreshCw className="w-3 h-3 animate-spin" />
              Loading geometry…
            </span>
          ) : geomData?.meshes?.length ? (
            <span className="text-[11px] font-mono text-slate-500 tabular-nums">
              {geomData.meshes.length} meshes · {geomData.total_faces.toLocaleString()} faces
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCameraPosition("focus")}
            title="Focus on TX and RX"
            className={`px-2 py-1 rounded text-[11px] font-medium transition-colors inline-flex items-center gap-1 ${
              viewMode === "focus"
                ? "bg-cobalt text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            <Crosshair className="w-3 h-3" />
            <span>Focus</span>
          </button>
          <button
            type="button"
            onClick={() => setCameraPosition("fit_scene")}
            title="Fit full scene"
            className={`px-2 py-1 rounded text-[11px] font-medium transition-colors inline-flex items-center gap-1 ${
              viewMode === "fit_scene"
                ? "bg-slate-700 text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            <Maximize2 className="w-3 h-3" />
            <span>Fit</span>
          </button>
          <button
            type="button"
            onClick={() => setCameraPosition("top")}
            className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
              viewMode === "top"
                ? "bg-slate-700 text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            Top
          </button>
          <button
            type="button"
            onClick={() => setCameraPosition("side")}
            className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
              viewMode === "side"
                ? "bg-slate-700 text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            Side
          </button>
          <button
            type="button"
            onClick={() => setShowGrid((g) => !g)}
            title="Toggle ground grid"
            className={`p-1.5 rounded transition-colors ${
              showGrid
                ? "bg-slate-700 text-white"
                : "text-slate-500 hover:text-white hover:bg-slate-800"
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 3D WebGL Canvas */}
      <div className="relative flex-1 min-h-0">
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing min-h-[320px]" />

        {/* Coordinate HUD */}
        <div className="absolute bottom-2.5 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none text-[11px] font-mono">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 bg-viewport-bg/85 px-2 py-0.5 rounded text-[#8EB0E6] border border-viewport-border">
              <span className="w-2 h-2 rounded-full bg-[#3B66B0]" />
              TX [{txPosition.map((v) => v.toFixed(1)).join(", ")}]
            </span>
            <span className="inline-flex items-center gap-1.5 bg-viewport-bg/85 px-2 py-0.5 rounded text-cyan-300 border border-viewport-border">
              <span className="w-2 h-2 rounded-sm bg-cyan-400" />
              RX [{rxPosition.map((v) => v.toFixed(1)).join(", ")}]
            </span>
          </div>
          <span className="hidden sm:inline bg-viewport-bg/75 px-2 py-0.5 rounded text-slate-500 border border-viewport-border">
            Drag to orbit · Right-drag to pan · Scroll to zoom
          </span>
        </div>
      </div>
    </div>
  );
}
