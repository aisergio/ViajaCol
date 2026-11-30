'use client';

import mapData from '@viajacol/content/data/geo/departamentos.json';
import type { RegionSlug } from '@viajacol/content/constants';
import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber';
import { Component, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Color, ExtrudeGeometry, Path, Shape } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { REGION_COLORS, type MapPin } from '../model/siteMap';

/**
 * Mapa 3D (spec 008, US3, research D-01). Este módulo, React Three Fiber y three.js solo se descargan
 * cuando la persona pulsa «Ver en 3D» (`next/dynamic` en `SiteMapSection`). Los departamentos se
 * extruyen desde los mismos contornos del póster y la región elegida sube. Con `frameloop="demand"` la
 * escena solo se dibuja cuando algo cambia, y no hay animaciones (movimiento reducido incluido).
 */

const { width: W, height: H } = mapData;
/** Alturas en unidades del mapa (1000 de ancho). */
const BASE = 14;
const RAISED = 46;
const STEM = 36;
/** Más de esto (px) entre bajar y soltar el puntero es un arrastre de la órbita, no un clic. */
const DRAG = 6;
const DIMMED = new Color('#c9d1d5');

type Props = {
  pins: readonly MapPin[];
  activeRegion: RegionSlug | null;
  onSelect: (slug: string) => void;
  onRegion: (region: RegionSlug) => void;
  onReady: () => void;
  onError: () => void;
};

/** Anillo `[x1, y1, …]` del póster → trazo de three con el norte hacia +y y el centro en el origen. */
function trace<T extends Shape | Path>(target: T, ring: readonly number[]): T {
  for (let index = 0; index < ring.length; index += 2) {
    const x = ring[index]! - W / 2;
    const y = H / 2 - ring[index + 1]!;
    if (index === 0) target.moveTo(x, y);
    else target.lineTo(x, y);
  }
  return target;
}

function extrude(polygons: readonly number[][][]): ExtrudeGeometry {
  const shapes = polygons.map(([outer = [], ...holes]) => {
    const shape = trace(new Shape(), outer);
    shape.holes = holes.map((hole) => trace(new Path(), hole));
    return shape;
  });
  return new ExtrudeGeometry(shapes, { depth: 1, bevelEnabled: false });
}

function Department({
  polygons,
  region,
  raised,
  dimmed,
  onRegion,
}: {
  polygons: number[][][];
  region: RegionSlug;
  raised: boolean;
  dimmed: boolean;
  onRegion: (region: RegionSlug) => void;
}) {
  const geometry = useMemo(() => extrude(polygons), [polygons]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const color = useMemo(() => {
    const base = new Color(REGION_COLORS[region]);
    return dimmed ? base.lerp(DIMMED, 0.65) : base;
  }, [region, dimmed]);

  return (
    <mesh
      geometry={geometry}
      scale={[1, 1, raised ? RAISED : BASE]}
      onClick={(event: ThreeEvent<MouseEvent>) => {
        if (event.delta > DRAG) return;
        event.stopPropagation();
        onRegion(region);
      }}
    >
      <meshLambertMaterial color={color} />
    </mesh>
  );
}

function Marker({
  pin,
  top,
  onSelect,
  onHover,
}: {
  pin: MapPin;
  top: number;
  onSelect: (slug: string) => void;
  onHover: (pin: MapPin | null) => void;
}) {
  const color = REGION_COLORS[pin.region];
  return (
    <group position={[pin.x - W / 2, H / 2 - pin.y, top]} scale={pin.selected ? 1.6 : 1}>
      <mesh position={[0, 0, STEM / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[2.5, 2.5, STEM, 8]} />
        <meshLambertMaterial color="#334155" />
      </mesh>
      <mesh
        position={[0, 0, STEM]}
        onClick={(event: ThreeEvent<MouseEvent>) => {
          if (event.delta > DRAG) return;
          event.stopPropagation();
          onSelect(pin.slug);
        }}
        onPointerOver={(event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation();
          onHover(pin);
        }}
        onPointerOut={() => onHover(null)}
      >
        <sphereGeometry args={[10, 20, 14]} />
        {/* Cabeza blanca teñida de su región: se distingue sobre el departamento del mismo color. */}
        <meshLambertMaterial
          color={pin.selected ? color : '#ffffff'}
          emissive={color}
          emissiveIntensity={pin.selected ? 0.5 : 0.25}
        />
      </mesh>
    </group>
  );
}

/** Órbita con límites: sin desplazamiento lateral y sin pasar por debajo del mapa. */
function Controls() {
  const camera = useThree((state) => state.camera);
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement);
    controls.enablePan = false;
    controls.minDistance = 600;
    controls.maxDistance = 2800;
    controls.maxPolarAngle = 1.25;
    controls.minAzimuthAngle = -Math.PI / 3;
    controls.maxAzimuthAngle = Math.PI / 3;
    const onChange = () => invalidate();
    controls.addEventListener('change', onChange);
    return () => {
      controls.removeEventListener('change', onChange);
      controls.dispose();
    };
  }, [camera, gl, invalidate]);

  return null;
}

class SceneBoundary extends Component<
  { onError: () => void; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch() {
    this.props.onError();
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function SiteMap3D({
  pins,
  activeRegion,
  onSelect,
  onRegion,
  onReady,
  onError,
}: Props) {
  const [hovered, setHovered] = useState<MapPin | null>(null);

  return (
    <SceneBoundary onError={onError}>
      <div className="relative size-full" style={{ cursor: hovered ? 'pointer' : undefined }}>
        <Canvas
          frameloop="demand"
          dpr={[1, 1.5]}
          camera={{ position: [0, 1050, 1200], fov: 40, near: 10, far: 8000 }}
          gl={{ antialias: true, powerPreference: 'low-power' }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener('webglcontextlost', () => onError(), { once: true });
            onReady();
          }}
        >
          <hemisphereLight args={['#ffffff', '#8a94a0', 1.4]} />
          <directionalLight position={[-500, 900, 700]} intensity={1.8} />
          <group rotation={[-Math.PI / 2, 0, 0]}>
            {mapData.departments.map((department) => {
              const region = department.region as RegionSlug;
              return (
                <Department
                  key={department.name}
                  polygons={department.polygons}
                  region={region}
                  raised={activeRegion === region}
                  dimmed={activeRegion !== null && activeRegion !== region}
                  onRegion={onRegion}
                />
              );
            })}
            {pins
              .filter((pin) => !pin.dimmed)
              .map((pin) => (
                <Marker
                  key={pin.slug}
                  pin={pin}
                  top={activeRegion !== null && pin.region === activeRegion ? RAISED : BASE}
                  onSelect={onSelect}
                  onHover={setHovered}
                />
              ))}
          </group>
          <Controls />
        </Canvas>
        {hovered ? (
          <p
            aria-hidden="true"
            className="pointer-events-none absolute top-2 left-2 rounded-md bg-background px-2 py-1 text-sm font-semibold shadow"
          >
            {hovered.name}
          </p>
        ) : null}
      </div>
    </SceneBoundary>
  );
}
