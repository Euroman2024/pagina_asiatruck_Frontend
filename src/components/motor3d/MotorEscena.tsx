"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type RefObject,
} from "react";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, OrbitControls, RoundedBox } from "@react-three/drei";
import type { Group, Mesh } from "three";

type OrbitControlsImpl = ComponentRef<typeof OrbitControls>;
import { PIEZA_POR_ID, type IdPieza } from "./partes";

/**
 * Motor diésel de 6 cilindros en línea hecho con figuras simples (sin modelos descargados).
 * Ejes: X a lo largo del motor (radiador adelante en -X, volante atrás en +X), Y arriba, Z a los lados
 * (escape y turbo en +Z, inyección y filtro de aceite en -Z).
 */

export interface MotorEscenaProps {
  seleccion: IdPieza | null;
  onSeleccionar: (id: IdPieza | null) => void;
  onHover: (id: IdPieza | null) => void;
  explosionado: boolean;
  encendido: boolean;
  /** El usuario pidió menos movimiento: sin giro automático */
  reducido: boolean;
  /** false cuando la sección no está en pantalla: se deja de dibujar */
  activo: boolean;
  /** Cambia para volver la cámara a su posición inicial */
  reinicio: number;
}

// Colores
const GRAFITO = "#2c3037";
const ACERO = "#4a5059";
const ALUMINIO = "#a7adb5";
const ROJO = "#c92c30";
const OXIDO = "#6a4a3c";
const NEGRO = "#17191d";

// Geometría compartida del tren alternativo
const X_CILINDROS = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5];
/** Orden de encendido 1-5-3-6-2-4: ángulo de cada muñequilla del cigüeñal */
const FASES = [0, 240, 120, 120, 240, 0].map((g) => (g * Math.PI) / 180);
const Y_CIGUENAL = -1.05;
const RADIO_MANIVELA = 0.18;
const LARGO_BIELA = 1.45;

/** Cámara inicial y distancia al centro del motor con el motor armado en pantalla ancha */
const CAMARA: [number, number, number] = [7, 5.2, 12];
const DISTANCIA = Math.hypot(CAMARA[0], CAMARA[1] - 0.2, CAMARA[2]);

interface EstadoMotor {
  explosion: RefObject<number>;
  angulo: RefObject<number>;
  seleccion: IdPieza | null;
  hover: IdPieza | null;
  setHover: (id: IdPieza | null) => void;
  onSeleccionar: (id: IdPieza | null) => void;
}
const MotorCtx = createContext<EstadoMotor | null>(null);
const PiezaCtx = createContext({ activa: false, atenuada: false });

function useMotor() {
  const ctx = useContext(MotorCtx);
  if (!ctx) throw new Error("Fuera del motor");
  return ctx;
}

export default function MotorEscena(props: MotorEscenaProps) {
  return (
    <Canvas
      frameloop={props.activo ? "always" : "never"}
      dpr={[1, 1.75]}
      camera={{ position: CAMARA, fov: 36 }}
      gl={{ antialias: true, alpha: true }}
      onPointerMissed={() => props.onSeleccionar(null)}
      style={{ touchAction: "none" }}
    >
      <Escena {...props} />
    </Canvas>
  );
}

function Escena({ seleccion, onSeleccionar, onHover, explosionado, encendido, reducido, reinicio }: MotorEscenaProps) {
  const explosion = useRef(0);
  const angulo = useRef(0);
  const velocidad = useRef(0);
  const controles = useRef<OrbitControlsImpl>(null);
  const [hover, setHoverLocal] = useState<IdPieza | null>(null);
  // Si el usuario giró la cámara se detiene el giro automático (hasta pulsar "Restablecer")
  const [giroEnReinicio, setGiroEnReinicio] = useState<number | null>(null);
  const usuarioGiro = giroEnReinicio === reinicio;

  // Animaciones suaves: separación de piezas, revoluciones y distancia de la cámara
  useFrame(({ camera, size }, dt) => {
    const paso = Math.min(dt, 0.05);
    explosion.current += ((explosionado ? 1 : 0) - explosion.current) * Math.min(1, paso * 4);
    velocidad.current += ((encendido ? 9 : 0) - velocidad.current) * Math.min(1, paso * 1.5);
    angulo.current += velocidad.current * paso;

    // Se aleja al desarmar (las piezas ocupan más) y en pantallas angostas (celular vertical)
    const objetivo = controles.current?.target;
    if (objetivo) {
      const aspecto = size.width / size.height;
      const deseada = DISTANCIA * (1 + 0.32 * explosion.current) * Math.max(1, 1.35 / aspecto);
      const direccion = camera.position.clone().sub(objetivo);
      const actual = direccion.length();
      direccion.setLength(actual + (deseada - actual) * Math.min(1, paso * 4));
      camera.position.copy(objetivo).add(direccion);
    }
  });

  useEffect(() => {
    controles.current?.reset();
  }, [reinicio]);

  // Cursor de "mano" sobre las piezas
  useEffect(() => {
    document.body.style.cursor = hover ? "pointer" : "";
    return () => {
      document.body.style.cursor = "";
    };
  }, [hover]);

  const valor = useMemo<EstadoMotor>(
    () => ({
      explosion,
      angulo,
      seleccion,
      hover,
      setHover: (id) => {
        setHoverLocal(id);
        onHover(id);
      },
      onSeleccionar,
    }),
    [seleccion, hover, onHover, onSeleccionar],
  );

  return (
    <MotorCtx.Provider value={valor}>
      <ambientLight intensity={0.45} />
      <hemisphereLight args={["#ffffff", "#2a2d33", 0.7]} />
      <directionalLight position={[6, 10, 7]} intensity={2.4} />
      <directionalLight position={[-8, 3, -6]} intensity={1.1} color="#ff9c9c" />
      <directionalLight position={[2, -4, 8]} intensity={0.35} />

      <group position={[0.6, 0, 0]}>
        <Radiador />
        <Ventilador />
        <Alternador />
        <TapaValvulas />
        <Culata />
        <Inyeccion />
        <Pistones />
        <Bloque />
        <Ciguenal />
        <Carter />
        <Escape />
        <Turbo />
        <FiltroAire />
        <FiltroAceite />
        <Arranque />
        <Volante />
      </group>

      <ContactShadows position={[0, -3.6, 0]} scale={18} far={5} blur={2.6} opacity={0.45} color="#000000" />

      <OrbitControls
        ref={controles}
        target={[0, 0.2, 0]}
        enablePan={false}
        enableZoom={false}
        minPolarAngle={0.35}
        maxPolarAngle={1.6}
        autoRotate={!reducido && !usuarioGiro && seleccion === null}
        autoRotateSpeed={0.7}
        onStart={() => setGiroEnReinicio(reinicio)}
      />
    </MotorCtx.Provider>
  );
}

/** Grupo seleccionable: se separa en la vista explosionada y se resalta al pasar o tocar */
function Pieza({ id, children }: { id: IdPieza; children: ReactNode }) {
  const { explosion, seleccion, hover, setHover, onSeleccionar } = useMotor();
  const grupo = useRef<Group>(null);
  const [sx, sy, sz] = PIEZA_POR_ID[id].separacion;

  useFrame(() => {
    const e = explosion.current;
    grupo.current?.position.set(sx * e, sy * e, sz * e);
  });

  const estado = useMemo(
    () => ({ activa: hover === id || seleccion === id, atenuada: seleccion !== null && seleccion !== id }),
    [hover, seleccion, id],
  );

  return (
    <group
      ref={grupo}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        setHover(id);
      }}
      onPointerOut={() => {
        if (hover === id) setHover(null);
      }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        if (e.delta > 6) return; // fue un arrastre para girar, no un clic
        onSeleccionar(seleccion === id ? null : id);
      }}
    >
      <PiezaCtx.Provider value={estado}>{children}</PiezaCtx.Provider>
    </group>
  );
}

/** Material de cada pieza: brilla en rojo si está activa y se vuelve translúcida si hay otra elegida */
function Mat({ color, metal = 0.55, rugosidad = 0.45 }: { color: string; metal?: number; rugosidad?: number }) {
  const { activa, atenuada } = useContext(PiezaCtx);
  return (
    <meshStandardMaterial
      color={color}
      metalness={metal}
      roughness={rugosidad}
      emissive={activa ? "#ff2a30" : "#000000"}
      emissiveIntensity={activa ? 0.55 : 0}
      transparent
      opacity={atenuada ? 0.22 : 1}
      depthWrite={!atenuada}
    />
  );
}

/** Cilindro orientado a lo largo del eje X */
function CilindroX({
  r,
  largo,
  position,
  color,
  metal,
  rugosidad,
  r2,
}: {
  r: number;
  largo: number;
  position: [number, number, number];
  color: string;
  metal?: number;
  rugosidad?: number;
  r2?: number;
}) {
  return (
    <mesh position={position} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[r2 ?? r, r, largo, 32]} />
      <Mat color={color} metal={metal} rugosidad={rugosidad} />
    </mesh>
  );
}

function Caja({
  size,
  position,
  color,
  metal,
  rugosidad,
  rotation,
}: {
  size: [number, number, number];
  position: [number, number, number];
  color: string;
  metal?: number;
  rugosidad?: number;
  rotation?: [number, number, number];
}) {
  return (
    <mesh position={position} rotation={rotation}>
      <boxGeometry args={size} />
      <Mat color={color} metal={metal} rugosidad={rugosidad} />
    </mesh>
  );
}

// ───────────────────────────── Piezas ─────────────────────────────

function Bloque() {
  return (
    <Pieza id="bloque">
      <Caja size={[6.1, 2, 2]} position={[0, 0, 0]} color={GRAFITO} metal={0.5} rugosidad={0.6} />
      {/* Nervios laterales y alojamientos de los cilindros */}
      {X_CILINDROS.map((x) => (
        <group key={x}>
          <Caja size={[0.5, 1.5, 0.12]} position={[x, 0.05, -1.04]} color={ACERO} />
          <Caja size={[0.5, 1.2, 0.1]} position={[x, -0.1, 1.03]} color={ACERO} />
        </group>
      ))}
      <Caja size={[6.2, 0.12, 2.08]} position={[0, 0.96, 0]} color={ACERO} />
    </Pieza>
  );
}

function Culata() {
  return (
    <Pieza id="culata">
      <Caja size={[6, 0.55, 1.9]} position={[0, 1.28, 0]} color={ACERO} metal={0.6} rugosidad={0.4} />
      {X_CILINDROS.map((x) => (
        <Caja key={x} size={[0.28, 0.3, 0.12]} position={[x, 1.28, 1.0]} color={GRAFITO} />
      ))}
    </Pieza>
  );
}

function TapaValvulas() {
  return (
    <Pieza id="tapa">
      <RoundedBox args={[5.6, 0.45, 1.45]} radius={0.12} smoothness={4} position={[0, 1.78, 0]}>
        <Mat color={ROJO} metal={0.35} rugosidad={0.32} />
      </RoundedBox>
      {/* Nervios y pernos */}
      {[-0.35, 0, 0.35].map((z) => (
        <Caja key={z} size={[5.2, 0.06, 0.08]} position={[0, 2.03, z]} color={ROJO} metal={0.35} rugosidad={0.32} />
      ))}
      {[-2.6, -1.3, 0, 1.3, 2.6].map((x) => (
        <mesh key={x} position={[x, 2.02, 0.62]}>
          <cylinderGeometry args={[0.05, 0.05, 0.08, 12]} />
          <Mat color={ALUMINIO} metal={0.9} rugosidad={0.2} />
        </mesh>
      ))}
      <mesh position={[1.8, 2.12, -0.3]}>
        <cylinderGeometry args={[0.16, 0.16, 0.14, 24]} />
        <Mat color={NEGRO} metal={0.2} rugosidad={0.7} />
      </mesh>
    </Pieza>
  );
}

function Inyeccion() {
  return (
    <Pieza id="inyeccion">
      {X_CILINDROS.map((x) => (
        <group key={x}>
          <mesh position={[x, 1.78, -0.92]}>
            <cylinderGeometry args={[0.065, 0.065, 0.55, 16]} />
            <Mat color={ALUMINIO} metal={0.9} rugosidad={0.25} />
          </mesh>
          <mesh position={[x, 2.1, -0.92]}>
            <cylinderGeometry args={[0.1, 0.1, 0.12, 16]} />
            <Mat color={NEGRO} metal={0.3} rugosidad={0.6} />
          </mesh>
        </group>
      ))}
      <CilindroX r={0.09} largo={5.6} position={[0, 2.22, -0.92]} color={ALUMINIO} metal={0.9} rugosidad={0.25} />
    </Pieza>
  );
}

function Pistones() {
  const { angulo } = useMotor();
  const pistones = useRef<(Mesh | null)[]>([]);
  const bielas = useRef<(Mesh | null)[]>([]);

  useFrame(() => {
    const a = angulo.current;
    FASES.forEach((fase, i) => {
      const pinY = Y_CIGUENAL + RADIO_MANIVELA * Math.cos(a + fase);
      const pinZ = RADIO_MANIVELA * Math.sin(a + fase);
      const pistonY = pinY + Math.sqrt(LARGO_BIELA ** 2 - pinZ ** 2);
      pistones.current[i]?.position.setY(pistonY + 0.12);
      const biela = bielas.current[i];
      if (biela) {
        biela.position.set(X_CILINDROS[i], (pistonY + pinY) / 2, pinZ / 2);
        biela.rotation.x = Math.atan2(pinZ, pistonY - pinY);
      }
    });
  });

  return (
    <Pieza id="pistones">
      {X_CILINDROS.map((x, i) => (
        <group key={x}>
          <mesh ref={(m) => { pistones.current[i] = m; }} position={[x, 0.5, 0]}>
            <cylinderGeometry args={[0.36, 0.36, 0.42, 32]} />
            <Mat color={ALUMINIO} metal={0.85} rugosidad={0.25} />
          </mesh>
          <mesh ref={(m) => { bielas.current[i] = m; }} position={[x, -0.4, 0]}>
            <boxGeometry args={[0.12, LARGO_BIELA, 0.16]} />
            <Mat color={ACERO} metal={0.8} rugosidad={0.3} />
          </mesh>
        </group>
      ))}
    </Pieza>
  );
}

function Ciguenal() {
  const { angulo } = useMotor();
  const eje = useRef<Group>(null);
  useFrame(() => {
    if (eje.current) eje.current.rotation.x = angulo.current;
  });
  return (
    <Pieza id="ciguenal">
      <group ref={eje} position={[0, Y_CIGUENAL, 0]}>
        <CilindroX r={0.13} largo={6.6} position={[0, 0, 0]} color={ACERO} metal={0.85} rugosidad={0.3} />
        {X_CILINDROS.map((x, i) => (
          <group key={x} rotation={[FASES[i], 0, 0]}>
            <Caja size={[0.1, 0.42, 0.3]} position={[x - 0.2, RADIO_MANIVELA / 2, 0]} color={ACERO} metal={0.8} rugosidad={0.3} />
            <Caja size={[0.1, 0.42, 0.3]} position={[x + 0.2, RADIO_MANIVELA / 2, 0]} color={ACERO} metal={0.8} rugosidad={0.3} />
            <CilindroX r={0.09} largo={0.4} position={[x, RADIO_MANIVELA, 0]} color={ALUMINIO} metal={0.9} rugosidad={0.2} />
          </group>
        ))}
        {/* Polea delantera */}
        <CilindroX r={0.42} largo={0.16} position={[-3.3, 0, 0]} color={NEGRO} metal={0.4} rugosidad={0.5} />
      </group>
    </Pieza>
  );
}

function Carter() {
  return (
    <Pieza id="carter">
      <Caja size={[5.6, 0.5, 1.7]} position={[0, -1.3, 0]} color={GRAFITO} metal={0.45} rugosidad={0.55} />
      <Caja size={[2.2, 0.45, 1.45]} position={[1.4, -1.72, 0]} color={GRAFITO} metal={0.45} rugosidad={0.55} />
      <mesh position={[1.4, -1.98, 0.4]}>
        <cylinderGeometry args={[0.08, 0.08, 0.08, 6]} />
        <Mat color={ALUMINIO} metal={0.9} rugosidad={0.2} />
      </mesh>
    </Pieza>
  );
}

function Escape() {
  return (
    <Pieza id="escape">
      {X_CILINDROS.map((x) => (
        <Caja key={x} size={[0.3, 0.28, 0.45]} position={[x, 1.2, 1.22]} color={OXIDO} metal={0.5} rugosidad={0.75} />
      ))}
      <CilindroX r={0.2} largo={5.4} position={[0, 1.2, 1.5]} color={OXIDO} metal={0.5} rugosidad={0.75} />
      <mesh position={[0.6, 1.45, 1.75]} rotation={[0.9, 0, 0]}>
        <cylinderGeometry args={[0.18, 0.18, 0.5, 20]} />
        <Mat color={OXIDO} metal={0.5} rugosidad={0.75} />
      </mesh>
    </Pieza>
  );
}

function Turbo() {
  const { angulo } = useMotor();
  const rueda = useRef<Group>(null);
  useFrame(() => {
    if (rueda.current) rueda.current.rotation.x = angulo.current * 6;
  });
  return (
    <Pieza id="turbo">
      <group position={[0.6, 1.75, 2.05]}>
        {/* Carcasa de turbina (escape) y de compresor (admisión) */}
        <mesh rotation={[0, Math.PI / 2, 0]} position={[-0.25, 0, 0]}>
          <torusGeometry args={[0.36, 0.2, 18, 40]} />
          <Mat color={OXIDO} metal={0.55} rugosidad={0.6} />
        </mesh>
        <mesh rotation={[0, Math.PI / 2, 0]} position={[0.4, 0, 0]}>
          <torusGeometry args={[0.4, 0.2, 18, 40]} />
          <Mat color={ALUMINIO} metal={0.85} rugosidad={0.25} />
        </mesh>
        <CilindroX r={0.18} largo={0.5} position={[0.08, 0, 0]} color={ACERO} metal={0.8} rugosidad={0.3} />
        <group ref={rueda} position={[0.4, 0, 0]}>
          {Array.from({ length: 8 }, (_, i) => (
            <Caja
              key={i}
              size={[0.06, 0.34, 0.06]}
              position={[0, 0, 0]}
              rotation={[(i * Math.PI) / 4, 0.4, 0]}
              color={ALUMINIO}
              metal={0.95}
              rugosidad={0.15}
            />
          ))}
        </group>
        <CilindroX r={0.2} largo={0.5} position={[0.85, 0, 0]} color={ALUMINIO} metal={0.85} rugosidad={0.25} />
      </group>
    </Pieza>
  );
}

function FiltroAire() {
  return (
    <Pieza id="filtroAire">
      <group position={[2.55, 1.75, 2.05]}>
        <CilindroX r={0.5} largo={1.5} position={[0, 0, 0]} color={NEGRO} metal={0.15} rugosidad={0.8} />
        <CilindroX r={0.52} largo={0.08} position={[-0.72, 0, 0]} color={ROJO} metal={0.3} rugosidad={0.4} />
        <CilindroX r={0.52} largo={0.08} position={[0.72, 0, 0]} color={ROJO} metal={0.3} rugosidad={0.4} />
        <CilindroX r={0.16} largo={0.6} position={[-1.0, 0, 0]} color={NEGRO} metal={0.2} rugosidad={0.7} />
      </group>
    </Pieza>
  );
}

function FiltroAceite() {
  return (
    <Pieza id="filtroAceite">
      <group position={[-1.2, -0.45, -1.3]}>
        <mesh>
          <cylinderGeometry args={[0.3, 0.3, 0.8, 32]} />
          <Mat color="#1d4ed8" metal={0.4} rugosidad={0.35} />
        </mesh>
        <mesh position={[0, 0.43, 0]}>
          <cylinderGeometry args={[0.33, 0.33, 0.08, 32]} />
          <Mat color={ALUMINIO} metal={0.9} rugosidad={0.25} />
        </mesh>
      </group>
    </Pieza>
  );
}

function Ventilador() {
  const { angulo } = useMotor();
  const aspas = useRef<Group>(null);
  useFrame(() => {
    if (aspas.current) aspas.current.rotation.x = angulo.current * 1.3;
  });
  return (
    <Pieza id="ventilador">
      {/* Bomba de agua */}
      <CilindroX r={0.3} largo={0.4} position={[-3.25, 0.35, 0]} color={ALUMINIO} metal={0.85} rugosidad={0.3} />
      <group ref={aspas} position={[-3.6, 0.35, 0]}>
        <CilindroX r={0.22} largo={0.22} position={[0, 0, 0]} color={NEGRO} metal={0.3} rugosidad={0.6} />
        {Array.from({ length: 7 }, (_, i) => (
          <group key={i} rotation={[(i * 2 * Math.PI) / 7, 0, 0]}>
            <Caja size={[0.04, 0.9, 0.3]} position={[0, 0.6, 0]} rotation={[0, 0.45, 0]} color={NEGRO} metal={0.2} rugosidad={0.6} />
          </group>
        ))}
      </group>
    </Pieza>
  );
}

function Radiador() {
  return (
    <Pieza id="radiador">
      <group position={[-4.35, 0.25, 0]}>
        <Caja size={[0.3, 2.7, 2.7]} position={[0, 0, 0]} color="#3b4048" metal={0.6} rugosidad={0.5} />
        {Array.from({ length: 13 }, (_, i) => (
          <Caja key={i} size={[0.34, 0.04, 2.45]} position={[0, -1.15 + i * 0.19, 0]} color={ALUMINIO} metal={0.85} rugosidad={0.35} />
        ))}
        <Caja size={[0.4, 0.22, 2.8]} position={[0, 1.42, 0]} color={NEGRO} metal={0.3} rugosidad={0.6} />
        <Caja size={[0.4, 0.22, 2.8]} position={[0, -1.42, 0]} color={NEGRO} metal={0.3} rugosidad={0.6} />
      </group>
    </Pieza>
  );
}

function Alternador() {
  return (
    <Pieza id="alternador">
      <group position={[-2.75, 0.85, 1.25]}>
        <CilindroX r={0.38} largo={0.6} position={[0, 0, 0]} color={ALUMINIO} metal={0.8} rugosidad={0.3} />
        <CilindroX r={0.16} largo={0.14} position={[-0.38, 0, 0]} color={NEGRO} metal={0.4} rugosidad={0.5} />
        {[0, 1, 2, 3].map((i) => (
          <Caja key={i} size={[0.62, 0.05, 0.78]} position={[0, 0, 0]} rotation={[(i * Math.PI) / 4, 0, 0]} color={GRAFITO} metal={0.6} rugosidad={0.4} />
        ))}
      </group>
    </Pieza>
  );
}

function Arranque() {
  return (
    <Pieza id="arranque">
      <group position={[2.75, -0.6, -1.3]}>
        <CilindroX r={0.24} largo={0.9} position={[0, 0, 0]} color={NEGRO} metal={0.4} rugosidad={0.5} />
        <CilindroX r={0.12} largo={0.55} position={[0, 0.3, 0]} color={ALUMINIO} metal={0.85} rugosidad={0.3} />
      </group>
    </Pieza>
  );
}

function Volante() {
  const { angulo } = useMotor();
  const disco = useRef<Group>(null);
  useFrame(() => {
    if (disco.current) disco.current.rotation.x = angulo.current;
  });
  return (
    <Pieza id="volante">
      <group ref={disco} position={[3.25, -0.2, 0]}>
        <CilindroX r={1.05} largo={0.14} position={[0, 0, 0]} color={ACERO} metal={0.85} rugosidad={0.3} />
        {Array.from({ length: 6 }, (_, i) => (
          <group key={i} rotation={[(i * Math.PI) / 3, 0, 0]}>
            <mesh position={[0.08, 0.6, 0]}>
              <cylinderGeometry args={[0.08, 0.08, 0.06, 12]} />
              <Mat color={GRAFITO} />
            </mesh>
          </group>
        ))}
      </group>
      {/* Campana del embrague */}
      <CilindroX r={1.15} r2={1.38} largo={0.7} position={[3.75, -0.2, 0]} color={GRAFITO} metal={0.5} rugosidad={0.55} />
    </Pieza>
  );
}
