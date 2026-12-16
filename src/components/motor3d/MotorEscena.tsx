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
import { ContactShadows, Environment, Lightformer, OrbitControls, RoundedBox } from "@react-three/drei";
import {
  CanvasTexture,
  CatmullRomCurve3,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
  type Group,
  type Texture,
} from "three";
import { PIEZA_POR_ID, type IdPieza } from "./partes";

type OrbitControlsImpl = ComponentRef<typeof OrbitControls>;

/**
 * Motor diésel de 6 cilindros en línea, modelado con figuras (sin archivos 3D descargados).
 * El realismo viene de: iluminación de estudio con reflejos (Lightformers, generada aquí mismo),
 * sombras, texturas procedurales de hierro fundido y aletas, y colores de un motor real.
 * Ejes: X a lo largo del motor (radiador adelante en -X, volante atrás en +X), Y arriba,
 * Z a los lados (escape y turbo en +Z, inyección y filtro de aceite en -Z).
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
  /** Transición de apertura: las piezas llegan volando desde todos lados y se ensamblan */
  entrada?: boolean;
  /** Pantalla táctil: el dedo desplaza la página (se gira con los botones) */
  tactil?: boolean;
  /** Giro pedido con los botones: cada cambio de `id` gira la cámara `angulo` radianes */
  giro?: { id: number; angulo: number };
}

// ───────────── Materiales: colores de un motor real ─────────────
type Acabado = { color: string; metal: number; rugosidad: number; textura?: "fundicion" | "aletas"; relieve?: number };

const PINTURA_BLOQUE: Acabado = { color: "#40464d", metal: 0.35, rugosidad: 0.62, textura: "fundicion", relieve: 0.012 };
const HIERRO: Acabado = { color: "#3a3c40", metal: 0.55, rugosidad: 0.72, textura: "fundicion", relieve: 0.018 };
const ALUMINIO: Acabado = { color: "#b4b8bd", metal: 0.9, rugosidad: 0.38, textura: "fundicion", relieve: 0.006 };
const ACERO: Acabado = { color: "#c9ccd1", metal: 1, rugosidad: 0.2 };
const ACERO_OSCURO: Acabado = { color: "#6b7077", metal: 0.9, rugosidad: 0.35 };
const ESCAPE: Acabado = { color: "#4a3a33", metal: 0.6, rugosidad: 0.82, textura: "fundicion", relieve: 0.022 };
const CAUCHO: Acabado = { color: "#131416", metal: 0, rugosidad: 0.88 };
const PLASTICO: Acabado = { color: "#1b1d20", metal: 0.05, rugosidad: 0.55 };
const LAMINA_NEGRA: Acabado = { color: "#202226", metal: 0.45, rugosidad: 0.45 };
const RADIADOR: Acabado = { color: "#8a8f95", metal: 0.85, rugosidad: 0.45, textura: "aletas", relieve: 0.03 };
const FILTRO_ACEITE: Acabado = { color: "#1e3a7a", metal: 0.5, rugosidad: 0.32 };
const COBRE: Acabado = { color: "#b06a3b", metal: 1, rugosidad: 0.3 };

// ───────────── Geometría compartida del tren alternativo ─────────────
const X_CILINDROS = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5];
/** Orden de encendido 1-5-3-6-2-4: ángulo de cada muñequilla del cigüeñal */
const FASES = [0, 240, 120, 120, 240, 0].map((g) => (g * Math.PI) / 180);
const Y_CIGUENAL = -1.05;
const RADIO_MANIVELA = 0.18;
const LARGO_BIELA = 1.45;
/** Plano de la correa y las poleas delanteras */
const X_CORREA = -3.42;

/** Cámara inicial y distancia al centro del motor armado en pantalla ancha */
const CAMARA: [number, number, number] = [7, 5.2, 12];
const DISTANCIA = Math.hypot(CAMARA[0], CAMARA[1] - 0.2, CAMARA[2]);
const EJE_Y = new Vector3(0, 1, 0);

interface EstadoMotor {
  explosion: RefObject<number>;
  angulo: RefObject<number>;
  entrada: boolean;
  inicioEntrada: RefObject<number | null>;
  seleccion: IdPieza | null;
  hover: IdPieza | null;
  setHover: (id: IdPieza | null) => void;
  onSeleccionar: (id: IdPieza | null) => void;
}
const MotorCtx = createContext<EstadoMotor | null>(null);
const PiezaCtx = createContext({ activa: false, atenuada: false });
const TexturasCtx = createContext<{ fundicion: Texture; aletas: Texture } | null>(null);

function useMotor() {
  const ctx = useContext(MotorCtx);
  if (!ctx) throw new Error("Fuera del motor");
  return ctx;
}

export default function MotorEscena(props: MotorEscenaProps) {
  return (
    <Canvas
      shadows
      frameloop={props.activo ? "always" : "never"}
      dpr={[1, 1.75]}
      camera={{ position: CAMARA, fov: 36 }}
      gl={{ antialias: true, alpha: true }}
      onPointerMissed={() => props.onSeleccionar(null)}
      style={{ touchAction: props.tactil ? "pan-y" : "none" }}
    >
      <Escena {...props} />
    </Canvas>
  );
}

// ───────────── Texturas procedurales ─────────────

/** Superficie de hierro fundido: manchas y poros finos (se usa como relieve y rugosidad) */
function crearTexturaFundicion() {
  const lado = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = lado;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#8a8a8a";
  ctx.fillRect(0, 0, lado, lado);
  for (let i = 0; i < 9000; i++) {
    const g = 95 + Math.floor(Math.random() * 90);
    ctx.fillStyle = `rgba(${g},${g},${g},${0.25 + Math.random() * 0.35})`;
    ctx.beginPath();
    ctx.arc(Math.random() * lado, Math.random() * lado, Math.random() * 2.2 + 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  const textura = new CanvasTexture(canvas);
  textura.wrapS = textura.wrapT = RepeatWrapping;
  textura.repeat.set(2, 2);
  return textura;
}

/** Panal del radiador: aletas verticales finas y tubos horizontales */
function crearTexturaAletas() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#9a9fa5";
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = "#4b4f55";
  for (let x = 0; x < 128; x += 3) ctx.fillRect(x, 0, 1, 128);
  ctx.fillStyle = "#c4c8cc";
  for (let y = 0; y < 128; y += 16) ctx.fillRect(0, y, 128, 3);
  const textura = new CanvasTexture(canvas);
  textura.wrapS = textura.wrapT = RepeatWrapping;
  textura.repeat.set(6, 6);
  textura.colorSpace = SRGBColorSpace;
  return textura;
}

// ───────────── Escena ─────────────

function Escena({
  seleccion,
  onSeleccionar,
  onHover,
  explosionado,
  encendido,
  reducido,
  reinicio,
  entrada = false,
  tactil = false,
  giro,
}: MotorEscenaProps) {
  const explosion = useRef(0);
  /** Segundo del reloj de la escena en que empieza la transición de apertura (null: aún no) */
  const inicioEntrada = useRef<number | null>(null);
  const paralaje = useRef<Group>(null);
  const giroPendiente = useRef(0);
  const angulo = useRef(0);
  const velocidad = useRef(0);
  const controles = useRef<OrbitControlsImpl>(null);
  const [hover, setHoverLocal] = useState<IdPieza | null>(null);
  // Si el usuario giró la cámara se detiene el giro automático (hasta pulsar "Restablecer")
  const [giroEnReinicio, setGiroEnReinicio] = useState<number | null>(null);
  const usuarioGiro = giroEnReinicio === reinicio;
  const texturas = useMemo(() => ({ fundicion: crearTexturaFundicion(), aletas: crearTexturaAletas() }), []);

  useEffect(
    () => () => {
      texturas.fundicion.dispose();
      texturas.aletas.dispose();
    },
    [texturas],
  );

  // Animaciones suaves: separación de piezas, revoluciones, paralaje y distancia de la cámara
  useFrame(({ camera, size, pointer, clock }, dt) => {
    const paso = Math.min(dt, 0.05);
    // La apertura arranca con el primer cuadro dibujado (un respiro para que la página termine de pintar)
    if (inicioEntrada.current === null) inicioEntrada.current = clock.elapsedTime + 0.35;
    explosion.current += ((explosionado ? 1 : 0) - explosion.current) * Math.min(1, paso * 2.6);
    velocidad.current += ((encendido ? 9 : 0) - velocidad.current) * Math.min(1, paso * 1.5);
    angulo.current += velocidad.current * paso;

    // El motor se inclina un poco hacia el puntero (solo con mouse y sin "reducir movimiento")
    const grupo = paralaje.current;
    if (grupo) {
      const activo = !reducido && !tactil;
      const objetivoY = activo ? pointer.x * 0.22 : 0;
      const objetivoX = activo ? -pointer.y * 0.08 : 0;
      grupo.rotation.y += (objetivoY - grupo.rotation.y) * Math.min(1, paso * 3);
      grupo.rotation.x += (objetivoX - grupo.rotation.x) * Math.min(1, paso * 3);
    }

    const objetivo = controles.current?.target;
    if (objetivo && Math.abs(giroPendiente.current) > 0.0005) {
      // Giro pedido con los botones: se reparte en varios cuadros para que se vea suave
      const parte = giroPendiente.current * Math.min(1, paso * 6);
      giroPendiente.current -= parte;
      const desde = camera.position.clone().sub(objetivo).applyAxisAngle(EJE_Y, parte);
      camera.position.copy(objetivo).add(desde);
      controles.current?.update();
    }
    // Se aleja al desarmar (las piezas ocupan más) y en pantallas angostas (celular vertical)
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

  useEffect(() => {
    if (giro) giroPendiente.current += giro.angulo;
  }, [giro]);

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
      entrada,
      inicioEntrada,
      seleccion,
      hover,
      setHover: (id) => {
        setHoverLocal(id);
        onHover(id);
      },
      onSeleccionar,
    }),
    [entrada, seleccion, hover, onHover, onSeleccionar],
  );

  return (
    <MotorCtx.Provider value={valor}>
      <TexturasCtx.Provider value={texturas}>
        {/* Estudio fotográfico: paneles de luz que se reflejan en el metal */}
        <Environment resolution={256} frames={1}>
          <Lightformer form="rect" intensity={2.8} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[14, 6, 1]} />
          <Lightformer form="rect" intensity={1.8} position={[-8, 2, 3]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
          <Lightformer form="rect" intensity={1.4} position={[8, 1.5, -2]} rotation-y={-Math.PI / 2} scale={[8, 2, 1]} />
          <Lightformer form="ring" intensity={1.2} position={[2, 3, 9]} scale={3} />
          <Lightformer form="rect" intensity={0.6} position={[0, -3, -8]} scale={[12, 2, 1]} />
        </Environment>

        <ambientLight intensity={0.2} />
        <directionalLight
          castShadow
          position={[5, 11, 7]}
          intensity={1.9}
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0004}
          shadow-normalBias={0.03}
          shadow-camera-left={-9}
          shadow-camera-right={9}
          shadow-camera-top={9}
          shadow-camera-bottom={-9}
          shadow-camera-near={1}
          shadow-camera-far={30}
        />
        <directionalLight position={[-9, 4, -6]} intensity={0.55} color="#dfe7ff" />
        {/* Contraluz rojo tenue: separa el motor del fondo oscuro, como en una foto de estudio */}
        <directionalLight position={[-2, 3, -10]} intensity={0.7} color="#ff5a4a" />

        <group ref={paralaje}>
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
        </group>

        <ContactShadows position={[0, -3.6, 0]} scale={20} far={5} blur={2.8} opacity={0.55} color="#000000" />

        <OrbitControls
          ref={controles}
          target={[0, 0.2, 0]}
          enablePan={false}
          enableZoom={false}
          enableRotate={!tactil}
          enableDamping
          dampingFactor={0.08}
          minPolarAngle={0.35}
          maxPolarAngle={1.6}
          autoRotate={!reducido && !usuarioGiro && seleccion === null}
          autoRotateSpeed={0.45}
          onStart={() => setGiroEnReinicio(reinicio)}
        />
      </TexturasCtx.Provider>
    </MotorCtx.Provider>
  );
}

// ───────────── Pieza seleccionable y materiales ─────────────

// ───────────── Transición de apertura ─────────────

/**
 * Cómo llega cada pieza al abrir la página: en orden de armado (primero el bloque, al final los
 * accesorios), desde fuera de la pantalla y por su lado natural, girando en el aire.
 */
const APERTURA: Record<IdPieza, { orden: number; desde: V3; giro: V3 }> = {
  bloque: { orden: 0, desde: [0, -9, 0], giro: [0, 0.6, 0] },
  ciguenal: { orden: 1, desde: [0, -10, 4], giro: [2.5, 0, 0] },
  pistones: { orden: 2, desde: [0, 10, 0], giro: [0, 1.2, 0] },
  carter: { orden: 3, desde: [0, -11, -3], giro: [0.5, 0, 0.4] },
  culata: { orden: 4, desde: [-4, 10, 3], giro: [0, 0, -0.6] },
  tapa: { orden: 5, desde: [4, 12, -3], giro: [0.4, 0, 0.7] },
  inyeccion: { orden: 6, desde: [-3, 11, -8], giro: [0, 1, 0] },
  escape: { orden: 7, desde: [3, 5, 11], giro: [0, -0.8, 0] },
  turbo: { orden: 8, desde: [7, 9, 10], giro: [1.6, 0.8, 0] },
  filtroAire: { orden: 9, desde: [12, 6, 7], giro: [0, 0, 1] },
  filtroAceite: { orden: 10, desde: [-5, -7, -11], giro: [1, 0, 1] },
  volante: { orden: 11, desde: [13, -2, 2], giro: [3, 0, 0] },
  arranque: { orden: 12, desde: [10, -7, -9], giro: [1.2, 0, 0] },
  alternador: { orden: 13, desde: [-10, 7, 9], giro: [1.4, 0, 0] },
  ventilador: { orden: 14, desde: [-12, 4, -3], giro: [3, 0, 0] },
  radiador: { orden: 15, desde: [-15, 1, 5], giro: [0, 0.8, 0] },
};
const RETRASO_ENTRE_PIEZAS = 0.11; // segundos
const DURACION_PIEZA = 1.05;

/** Llega rápido, se pasa un poco y vuelve: se siente como una pieza que encaja */
function encajar(t: number) {
  const k = 1.5;
  const x = t - 1;
  return 1 + (k + 1) * x * x * x + k * x * x;
}

/** Grupo seleccionable: se separa en la vista explosionada y se resalta al pasar o tocar */
function Pieza({ id, children }: { id: IdPieza; children: ReactNode }) {
  const { explosion, entrada, inicioEntrada, seleccion, hover, setHover, onSeleccionar } = useMotor();
  const grupo = useRef<Group>(null);
  const [sx, sy, sz] = PIEZA_POR_ID[id].separacion;
  const apertura = APERTURA[id];

  useFrame(({ clock }) => {
    const g = grupo.current;
    if (!g) return;
    const e = explosion.current;

    // Avance de la llegada de esta pieza: 0 = todavía fuera de la pantalla, 1 = en su lugar
    let resto = 0;
    const inicio = inicioEntrada.current;
    if (entrada && inicio !== null) {
      const t = (clock.elapsedTime - inicio - apertura.orden * RETRASO_ENTRE_PIEZAS) / DURACION_PIEZA;
      resto = t <= 0 ? 1 : t >= 1 ? 0 : 1 - encajar(t);
    }
    const [dx, dy, dz] = apertura.desde;
    const [gx, gy, gz] = apertura.giro;
    g.position.set(sx * e + dx * resto, sy * e + dy * resto, sz * e + dz * resto);
    g.rotation.set(gx * resto, gy * resto, gz * resto);
    g.visible = resto < 0.999; // antes de su turno no se ve (evita que asome por un borde)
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

/** Material físico de cada pieza. Activa: leve brillo cálido; si hay otra elegida, translúcida */
function Mat({ acabado }: { acabado: Acabado }) {
  const { activa, atenuada } = useContext(PiezaCtx);
  const texturas = useContext(TexturasCtx);
  const textura = acabado.textura && texturas ? texturas[acabado.textura] : undefined;
  return (
    <meshStandardMaterial
      color={acabado.color}
      metalness={acabado.metal}
      roughness={acabado.rugosidad}
      map={acabado.textura === "aletas" ? textura : undefined}
      roughnessMap={acabado.textura === "fundicion" ? textura : undefined}
      bumpMap={textura}
      bumpScale={acabado.relieve ?? 0}
      envMapIntensity={1}
      emissive={activa ? "#ff4a2e" : "#000000"}
      emissiveIntensity={activa ? 0.22 : 0}
      transparent
      opacity={atenuada ? 0.18 : 1}
      depthWrite={!atenuada}
    />
  );
}

type V3 = [number, number, number];

/** Cilindro a lo largo del eje X (r2: radio del extremo -X, para conos) */
function CilindroX({ r, largo, position, acabado, r2, lados = 40 }: { r: number; largo: number; position: V3; acabado: Acabado; r2?: number; lados?: number }) {
  return (
    <mesh position={position} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
      <cylinderGeometry args={[r2 ?? r, r, largo, lados]} />
      <Mat acabado={acabado} />
    </mesh>
  );
}

/** Cilindro vertical */
function CilindroY({ r, alto, position, acabado, lados = 32 }: { r: number; alto: number; position: V3; acabado: Acabado; lados?: number }) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <cylinderGeometry args={[r, r, alto, lados]} />
      <Mat acabado={acabado} />
    </mesh>
  );
}

/** Disco/cilindro mirando hacia Z */
function CilindroZ({ r, largo, position, acabado, lados = 24 }: { r: number; largo: number; position: V3; acabado: Acabado; lados?: number }) {
  return (
    <mesh position={position} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[r, r, largo, lados]} />
      <Mat acabado={acabado} />
    </mesh>
  );
}

/** Caja con aristas redondeadas (las piezas fundidas no tienen filos perfectos) */
function Bloquecito({ size, position, acabado, radio = 0.04, rotation }: { size: V3; position: V3; acabado: Acabado; radio?: number; rotation?: V3 }) {
  return (
    <RoundedBox args={size} radius={Math.min(radio, ...size.map((s) => s / 2.2))} smoothness={3} position={position} rotation={rotation} castShadow receiveShadow>
      <Mat acabado={acabado} />
    </RoundedBox>
  );
}

/** Tubo curvo que pasa por los puntos dados (escape, mangueras, cañerías) */
function Tubo({ puntos, r, acabado, cerrado = false, segmentos = 64 }: { puntos: V3[]; r: number; acabado: Acabado; cerrado?: boolean; segmentos?: number }) {
  // Los puntos llegan como arreglo nuevo en cada render: se comparan por su contenido
  const clave = JSON.stringify(puntos);
  const curva = useMemo(
    () => new CatmullRomCurve3((JSON.parse(clave) as V3[]).map((p) => new Vector3(...p)), cerrado, "catmullrom", 0.5),
    [clave, cerrado],
  );
  return (
    <mesh castShadow receiveShadow>
      <tubeGeometry args={[curva, segmentos, r, 14, cerrado]} />
      <Mat acabado={acabado} />
    </mesh>
  );
}

/** Perno hexagonal; `eje` indica hacia dónde mira la cabeza */
function Perno({ position, eje = "y", r = 0.045 }: { position: V3; eje?: "x" | "y" | "z"; r?: number }) {
  const rotacion: V3 = eje === "x" ? [0, 0, Math.PI / 2] : eje === "z" ? [Math.PI / 2, 0, 0] : [0, 0, 0];
  return (
    <mesh position={position} rotation={rotacion} castShadow>
      <cylinderGeometry args={[r, r, r * 1.2, 6]} />
      <Mat acabado={ACERO_OSCURO} />
    </mesh>
  );
}

// ───────────── Piezas ─────────────

function Bloque() {
  return (
    <Pieza id="bloque">
      <Bloquecito size={[6.1, 2, 2]} position={[0, 0, 0]} acabado={PINTURA_BLOQUE} radio={0.08} />
      {/* Camisas de agua: un abultamiento por cilindro a cada lado */}
      {X_CILINDROS.map((x) => (
        <group key={x}>
          <Bloquecito size={[0.82, 1.35, 0.16]} position={[x, 0.12, -1.04]} acabado={PINTURA_BLOQUE} radio={0.07} />
          <Bloquecito size={[0.82, 1.1, 0.12]} position={[x, 0.0, 1.02]} acabado={PINTURA_BLOQUE} radio={0.05} />
          <CilindroZ r={0.09} largo={0.06} position={[x, -0.68, -1.1]} acabado={ACERO_OSCURO} />
        </group>
      ))}
      {/* Pestañas superior e inferior con pernos */}
      <Bloquecito size={[6.24, 0.1, 2.12]} position={[0, 0.96, 0]} acabado={PINTURA_BLOQUE} radio={0.03} />
      <Bloquecito size={[6.3, 0.12, 2.18]} position={[0, -0.95, 0]} acabado={PINTURA_BLOQUE} radio={0.03} />
      {[-2.9, -1.45, 0, 1.45, 2.9].map((x) => (
        <group key={x}>
          <Perno position={[x, -0.95, 1.1]} eje="z" />
          <Perno position={[x, -0.95, -1.1]} eje="z" />
        </group>
      ))}
      {/* Tapa de distribución delantera */}
      <Bloquecito size={[0.32, 1.9, 1.95]} position={[-3.13, 0.05, 0]} acabado={HIERRO} radio={0.12} />
    </Pieza>
  );
}

function Culata() {
  return (
    <Pieza id="culata">
      <Bloquecito size={[6, 0.55, 1.95]} position={[0, 1.28, 0]} acabado={PINTURA_BLOQUE} radio={0.05} />
      {/* Múltiple de admisión (lado de la inyección) */}
      <Bloquecito size={[5.5, 0.34, 0.32]} position={[0, 1.18, -1.15]} acabado={ALUMINIO} radio={0.1} />
      {X_CILINDROS.map((x) => (
        <Bloquecito key={x} size={[0.36, 0.3, 0.22]} position={[x, 1.24, -1.0]} acabado={ALUMINIO} radio={0.06} />
      ))}
      {/* Caja del termostato con salida de agua */}
      <Bloquecito size={[0.4, 0.3, 0.4]} position={[-2.75, 1.45, 0.55]} acabado={ALUMINIO} radio={0.08} />
      {[-2.7, -1.35, 0, 1.35, 2.7].map((x) => (
        <Perno key={x} position={[x, 1.03, 1.0]} eje="z" />
      ))}
    </Pieza>
  );
}

function TapaValvulas() {
  return (
    <Pieza id="tapa">
      <Bloquecito size={[5.7, 0.42, 1.5]} position={[0, 1.76, 0]} acabado={ALUMINIO} radio={0.14} />
      {/* Nervios de refuerzo fundidos */}
      {[-0.42, 0, 0.42].map((z) => (
        <Bloquecito key={z} size={[5.2, 0.07, 0.07]} position={[0, 1.99, z]} acabado={ALUMINIO} radio={0.03} />
      ))}
      {X_CILINDROS.map((x) => (
        <Bloquecito key={x} size={[0.06, 0.06, 1.25]} position={[x + 0.5, 1.99, 0]} acabado={ALUMINIO} radio={0.025} />
      ))}
      {/* Pernos perimetrales */}
      {[-2.6, -1.3, 0, 1.3, 2.6].flatMap((x) => [
        <Perno key={`${x}a`} position={[x, 1.98, 0.68]} />,
        <Perno key={`${x}b`} position={[x, 1.98, -0.68]} />,
      ])}
      {/* Tapón de llenado de aceite y respiradero */}
      <CilindroY r={0.17} alto={0.16} position={[1.8, 2.06, -0.2]} acabado={PLASTICO} lados={20} />
      <Tubo puntos={[[-2.3, 1.98, 0.3], [-2.6, 2.2, 0.5], [-3.0, 2.0, 0.8], [-3.2, 1.4, 0.95]]} r={0.05} acabado={CAUCHO} />
    </Pieza>
  );
}

function Inyeccion() {
  return (
    <Pieza id="inyeccion">
      {X_CILINDROS.map((x) => (
        <group key={x}>
          <CilindroY r={0.06} alto={0.55} position={[x, 1.8, -0.88]} acabado={ACERO} lados={16} />
          <Bloquecito size={[0.16, 0.12, 0.12]} position={[x, 2.1, -0.88]} acabado={PLASTICO} radio={0.03} />
          {/* Cañería de alta presión del riel a cada inyector */}
          <Tubo puntos={[[x, 2.32, -1.12], [x, 2.24, -0.98], [x, 2.06, -0.92]]} r={0.022} acabado={ACERO} segmentos={16} />
        </group>
      ))}
      <CilindroX r={0.1} largo={5.6} position={[0, 2.32, -1.12]} acabado={ACERO} />
      <Tubo puntos={[[2.8, 2.32, -1.12], [3.1, 2.0, -1.2], [3.0, 0.9, -1.3], [2.6, 0.2, -1.35]]} r={0.03} acabado={ACERO} />
    </Pieza>
  );
}

function Pistones() {
  const { angulo } = useMotor();
  const pistones = useRef<(Group | null)[]>([]);
  const bielas = useRef<(Group | null)[]>([]);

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
          <group ref={(g) => { pistones.current[i] = g; }} position={[x, 0.5, 0]}>
            <CilindroY r={0.36} alto={0.42} position={[0, 0, 0]} acabado={ALUMINIO} lados={40} />
            {/* Ranuras de los anillos */}
            {[0.13, 0.07, 0.01].map((y) => (
              <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.362, 0.012, 8, 40]} />
                <Mat acabado={ACERO_OSCURO} />
              </mesh>
            ))}
          </group>
          <group ref={(g) => { bielas.current[i] = g; }} position={[x, -0.4, 0]}>
            <Bloquecito size={[0.1, LARGO_BIELA - 0.2, 0.14]} position={[0, 0, 0]} acabado={ACERO} radio={0.03} />
            <CilindroX r={0.14} largo={0.14} position={[0, -LARGO_BIELA / 2 + 0.05, 0]} acabado={ACERO} />
          </group>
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
        {/* Muñones de bancada pulidos */}
        <CilindroX r={0.13} largo={6.6} position={[0, 0, 0]} acabado={ACERO} />
        {X_CILINDROS.map((x, i) => (
          <group key={x} rotation={[FASES[i], 0, 0]}>
            {/* Brazos con contrapeso */}
            {[-0.2, 0.2].map((dx) => (
              <group key={dx} position={[x + dx, 0, 0]}>
                <Bloquecito size={[0.1, 0.34, 0.26]} position={[0, RADIO_MANIVELA / 2, 0]} acabado={HIERRO} radio={0.04} />
                <mesh position={[0, -0.06, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.3, 0.3, 0.1, 24, 1, false, Math.PI / 2, Math.PI]} />
                  <Mat acabado={HIERRO} />
                </mesh>
              </group>
            ))}
            {/* Muñequilla */}
            <CilindroX r={0.09} largo={0.32} position={[x, RADIO_MANIVELA, 0]} acabado={ACERO} />
          </group>
        ))}
        {/* Dámper / polea delantera con ranuras de la correa */}
        <CilindroX r={0.44} largo={0.18} position={[X_CORREA, 0, 0]} acabado={HIERRO} />
        <mesh position={[X_CORREA, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.44, 0.025, 8, 48]} />
          <Mat acabado={ACERO_OSCURO} />
        </mesh>
      </group>
    </Pieza>
  );
}

function Carter() {
  return (
    <Pieza id="carter">
      <Bloquecito size={[5.7, 0.48, 1.8]} position={[0, -1.28, 0]} acabado={LAMINA_NEGRA} radio={0.1} />
      <Bloquecito size={[2.3, 0.5, 1.5]} position={[1.4, -1.68, 0]} acabado={LAMINA_NEGRA} radio={0.12} />
      {/* Pestaña con pernos */}
      <Bloquecito size={[5.9, 0.06, 1.98]} position={[0, -1.04, 0]} acabado={LAMINA_NEGRA} radio={0.02} />
      {[-2.6, -1.3, 0, 1.3, 2.6].map((x) => (
        <Perno key={x} position={[x, -1.04, 0.95]} eje="z" r={0.035} />
      ))}
      {/* Tapón de drenaje */}
      <CilindroY r={0.06} alto={0.06} position={[1.4, -1.95, 0.4]} acabado={ACERO_OSCURO} lados={6} />
    </Pieza>
  );
}

function Escape() {
  // Cada tubo sale del puerto de la culata y baja hasta el colector
  return (
    <Pieza id="escape">
      {X_CILINDROS.map((x) => (
        <group key={x}>
          <Bloquecito size={[0.42, 0.36, 0.08]} position={[x, 1.26, 1.0]} acabado={ESCAPE} radio={0.03} />
          <Tubo
            puntos={[[x, 1.26, 1.0], [x, 1.26, 1.25], [x * 0.92 + 0.05, 1.12, 1.45]]}
            r={0.13}
            acabado={ESCAPE}
            segmentos={20}
          />
        </group>
      ))}
      <Tubo puntos={[[-2.6, 1.1, 1.48], [-1, 1.1, 1.5], [0.4, 1.12, 1.52], [0.6, 1.3, 1.7], [0.45, 1.6, 1.95]]} r={0.17} acabado={ESCAPE} />
      <CilindroX r={0.17} largo={1.4} position={[1.7, 1.1, 1.48]} acabado={ESCAPE} />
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
        {/* Carcasa de turbina (hierro, lado del escape) */}
        <mesh rotation={[0, Math.PI / 2, 0]} position={[-0.25, 0, 0]} castShadow receiveShadow>
          <torusGeometry args={[0.34, 0.22, 24, 48]} />
          <Mat acabado={ESCAPE} />
        </mesh>
        <CilindroX r={0.3} largo={0.3} position={[-0.25, 0, 0]} acabado={ESCAPE} />
        {/* Cartucho central */}
        <CilindroX r={0.2} largo={0.42} position={[0.12, 0, 0]} acabado={ACERO_OSCURO} />
        {/* Carcasa del compresor (aluminio, lado de admisión) */}
        <mesh rotation={[0, Math.PI / 2, 0]} position={[0.5, 0, 0]} castShadow receiveShadow>
          <torusGeometry args={[0.38, 0.2, 24, 48]} />
          <Mat acabado={ALUMINIO} />
        </mesh>
        <CilindroX r={0.24} largo={0.32} position={[0.8, 0, 0]} acabado={ALUMINIO} />
        {/* Rueda del compresor visible por la boca de entrada */}
        <group ref={rueda} position={[0.97, 0, 0]}>
          {Array.from({ length: 10 }, (_, i) => (
            <group key={i} rotation={[(i * Math.PI) / 5, 0, 0]}>
              <Bloquecito size={[0.03, 0.2, 0.05]} position={[0, 0.1, 0]} rotation={[0, 0.5, 0]} acabado={ACERO} radio={0.01} />
            </group>
          ))}
        </group>
        {/* Salida de aire comprimido hacia el intercooler (adelante) */}
        <Tubo
          puntos={[[0.5, 0.42, 0], [0.4, 0.62, -0.15], [-0.8, 0.62, -0.25], [-3.0, 0.4, -0.4], [-4.3, 0.0, -0.5]]}
          r={0.11}
          acabado={CAUCHO}
        />
      </group>
    </Pieza>
  );
}

function FiltroAire() {
  return (
    <Pieza id="filtroAire">
      <group position={[2.65, 1.75, 2.05]}>
        <CilindroX r={0.52} largo={1.5} position={[0, 0, 0]} acabado={PLASTICO} lados={48} />
        {/* Nervios y abrazaderas de las tapas */}
        {[-0.45, -0.15, 0.15, 0.45].map((x) => (
          <mesh key={x} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.52, 0.018, 8, 48]} />
            <Mat acabado={PLASTICO} />
          </mesh>
        ))}
        {[-0.74, 0.74].map((x) => (
          <CilindroX key={x} r={0.54} largo={0.06} position={[x, 0, 0]} acabado={ACERO_OSCURO} lados={48} />
        ))}
        {/* Manguera hacia la entrada del compresor */}
        <Tubo puntos={[[-0.75, 0, 0], [-0.95, 0, 0], [-1.12, 0, 0]]} r={0.2} acabado={CAUCHO} segmentos={12} />
      </group>
    </Pieza>
  );
}

function FiltroAceite() {
  return (
    <Pieza id="filtroAceite">
      <group position={[-1.2, -0.45, -1.32]}>
        <CilindroY r={0.3} alto={0.78} position={[0, 0, 0]} acabado={FILTRO_ACEITE} lados={40} />
        {/* Base engargolada y cabezal de aluminio */}
        <mesh position={[0, 0.38, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.3, 0.03, 10, 40]} />
          <Mat acabado={ACERO} />
        </mesh>
        <Bloquecito size={[0.7, 0.16, 0.5]} position={[0, 0.5, 0.12]} acabado={ALUMINIO} radio={0.05} />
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
  // Correa: pasa por el dámper del cigüeñal, el tensor, el alternador y la bomba de agua
  const correa: V3[] = [
    [X_CORREA, -1.5, 0],
    [X_CORREA, -1.18, 0.42],
    [X_CORREA, -0.42, 0.86],
    [X_CORREA, 0.55, 1.58],
    [X_CORREA, 1.24, 1.38],
    [X_CORREA, 0.6, 0.05],
    [X_CORREA, 0.32, -0.27],
    [X_CORREA, -0.6, -0.45],
    [X_CORREA, -1.2, -0.4],
  ];
  return (
    <Pieza id="ventilador">
      {/* Bomba de agua y su polea */}
      <Bloquecito size={[0.4, 0.6, 0.6]} position={[-3.2, 0.35, 0]} acabado={ALUMINIO} radio={0.1} />
      <CilindroX r={0.26} largo={0.14} position={[X_CORREA, 0.35, 0]} acabado={HIERRO} />
      {/* Tensor */}
      <CilindroX r={0.16} largo={0.12} position={[X_CORREA, -0.42, 0.7]} acabado={ACERO} />
      <Tubo puntos={correa} r={0.035} acabado={CAUCHO} cerrado segmentos={120} />
      {/* Embrague viscoso y aspas */}
      <group ref={aspas} position={[-3.72, 0.35, 0]}>
        <CilindroX r={0.28} largo={0.22} position={[0, 0, 0]} acabado={ALUMINIO} />
        {Array.from({ length: 9 }, (_, i) => (
          <group key={i} rotation={[(i * 2 * Math.PI) / 9, 0, 0]}>
            <Bloquecito size={[0.03, 0.82, 0.26]} position={[0, 0.66, 0]} rotation={[0, 0.5, 0.06]} acabado={PLASTICO} radio={0.012} />
          </group>
        ))}
      </group>
    </Pieza>
  );
}

function Radiador() {
  return (
    <Pieza id="radiador">
      <group position={[-4.55, 0.25, 0]}>
        {/* Panal y tanques plásticos */}
        <Bloquecito size={[0.26, 2.4, 2.5]} position={[0, 0, 0]} acabado={RADIADOR} radio={0.02} />
        <Bloquecito size={[0.36, 0.26, 2.7]} position={[0, 1.3, 0]} acabado={PLASTICO} radio={0.06} />
        <Bloquecito size={[0.36, 0.26, 2.7]} position={[0, -1.3, 0]} acabado={PLASTICO} radio={0.06} />
        {/* Cubierta (shroud) del ventilador */}
        <mesh position={[0.4, 0.1, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
          <torusGeometry args={[1.02, 0.07, 12, 56]} />
          <Mat acabado={PLASTICO} />
        </mesh>
        <CilindroX r={1.06} r2={1.18} largo={0.45} position={[0.25, 0.1, 0]} acabado={PLASTICO} lados={56} />
        {/* Mangueras superior (al termostato) e inferior (a la bomba) */}
        <Tubo puntos={[[0.15, 1.3, 0.55], [0.6, 1.45, 0.6], [1.3, 1.35, 0.6], [1.85, 1.2, 0.55]]} r={0.1} acabado={CAUCHO} />
        <Tubo puntos={[[0.15, -1.3, -0.6], [0.7, -1.2, -0.65], [1.1, -0.4, -0.5], [1.3, 0.05, -0.25]]} r={0.1} acabado={CAUCHO} />
      </group>
    </Pieza>
  );
}

function Alternador() {
  return (
    <Pieza id="alternador">
      <group position={[-2.75, 0.85, 1.38]}>
        <CilindroX r={0.38} largo={0.62} position={[0, 0, 0]} acabado={ALUMINIO} lados={40} />
        {/* Ranuras de ventilación */}
        {Array.from({ length: 8 }, (_, i) => (
          <group key={i} rotation={[(i * Math.PI) / 4, 0, 0]}>
            <Bloquecito size={[0.5, 0.04, 0.05]} position={[0, 0.37, 0]} acabado={HIERRO} radio={0.015} />
          </group>
        ))}
        <CilindroX r={0.3} largo={0.12} position={[0.37, 0, 0]} acabado={PLASTICO} />
        {/* Eje y polea en el plano de la correa */}
        <CilindroX r={0.04} largo={0.4} position={[-0.47, 0, 0]} acabado={ACERO} />
        <CilindroX r={0.17} largo={0.14} position={[X_CORREA + 2.75, 0, 0]} acabado={ACERO_OSCURO} />
        <CilindroY r={0.05} alto={0.1} position={[0.3, 0.38, 0]} acabado={COBRE} lados={6} />
      </group>
    </Pieza>
  );
}

function Arranque() {
  return (
    <Pieza id="arranque">
      <group position={[2.75, -0.6, -1.32]}>
        <CilindroX r={0.25} largo={0.9} position={[0, 0, 0]} acabado={LAMINA_NEGRA} />
        <CilindroX r={0.13} largo={0.56} position={[0, 0.31, 0]} acabado={ALUMINIO} />
        <CilindroY r={0.04} alto={0.12} position={[-0.15, 0.47, 0]} acabado={COBRE} lados={6} />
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
        <CilindroX r={1.02} largo={0.16} position={[0, 0, 0]} acabado={ACERO_OSCURO} lados={64} />
        <CilindroX r={0.55} largo={0.2} position={[0, 0, 0]} acabado={ACERO} lados={48} />
        {/* Corona dentada */}
        {Array.from({ length: 72 }, (_, i) => (
          <group key={i} rotation={[(i * 2 * Math.PI) / 72, 0, 0]}>
            <mesh position={[0, 1.06, 0]}>
              <boxGeometry args={[0.12, 0.08, 0.05]} />
              <Mat acabado={ACERO_OSCURO} />
            </mesh>
          </group>
        ))}
        {Array.from({ length: 6 }, (_, i) => (
          <group key={i} rotation={[(i * Math.PI) / 3, 0, 0]}>
            <Perno position={[0.1, 0.4, 0]} eje="x" r={0.05} />
          </group>
        ))}
      </group>
      {/* Campana del embrague con pernos de unión */}
      <CilindroX r={1.15} r2={1.38} largo={0.7} position={[3.75, -0.2, 0]} acabado={PINTURA_BLOQUE} lados={64} />
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i * 2 * Math.PI) / 10;
        return <Perno key={i} position={[3.38, -0.2 + 1.38 * Math.cos(a), 1.38 * Math.sin(a)]} eje="x" r={0.05} />;
      })}
    </Pieza>
  );
}
