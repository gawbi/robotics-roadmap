import { useThree } from '@react-three/fiber'
import { ThreeCanvas } from '@remotion/three'
import { Fragment, type ReactNode } from 'react'
import { AbsoluteFill } from 'remotion'
import * as THREE from 'three'
import { Appear, Label, Panel, PauseWrite, prog, useSec } from '../kit'
import { LessonVideo } from '../LessonVideo'
import { C, MONO } from '../theme'
import narration from './euler-conventions.narration.json'
import { script } from './euler-conventions.script'

// Numbers follow lessons/euler-conventions/README.md (see euler-conventions.script.ts). The 3D scenes are drawn to scale: every
// pose is the rotation matrix the lesson computes, built here from Rx, Ry, Rz in the same order. The gripper is a schematic box
// and two fingers along the tool z axis; no model files are loaded.

// ---------- rotation math (row-major 3×3) ----------

type M3 = number[]
const RAD = Math.PI / 180
const I3: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1]
const rx = (d: number): M3 => {
  const c = Math.cos(d * RAD), s = Math.sin(d * RAD)
  return [1, 0, 0, 0, c, -s, 0, s, c]
}
const ry = (d: number): M3 => {
  const c = Math.cos(d * RAD), s = Math.sin(d * RAD)
  return [c, 0, s, 0, 1, 0, -s, 0, c]
}
const rz = (d: number): M3 => {
  const c = Math.cos(d * RAD), s = Math.sin(d * RAD)
  return [c, -s, 0, s, c, 0, 0, 0, 1]
}
const mul = (a: M3, b: M3): M3 => {
  const out: M3 = []
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) out.push(a[3 * i] * b[j] + a[3 * i + 1] * b[3 + j] + a[3 * i + 2] * b[6 + j])
  return out
}
const col = (m: M3, j: number): [number, number, number] => [m[j], m[3 + j], m[6 + j]]
const apply = (m: M3, v: number[]): [number, number, number] => [0, 1, 2].map((i) => m[3 * i] * v[0] + m[3 * i + 1] * v[1] + m[3 * i + 2] * v[2]) as [number, number, number]

type Conv = 'ext' | 'int'

/** pose after roll, pitch, yaw applied one after another; pr, pp, py are how far each has gone (0 ~ 1) */
function pose(conv: Conv, [r, p, y]: number[], [pr, pp, py]: number[]): M3 {
  return conv === 'ext' ? mul(rz(y * py), mul(ry(p * pp), rx(r * pr))) : mul(rx(r * pr), mul(ry(p * pp), rz(y * py)))
}

/** the axis the current step turns about: a fixed world axis (extrinsic) or the tool's own axis as it is now (intrinsic) */
function stepAxis(conv: Conv, rpy: number[], step: number): [number, number, number] {
  if (conv === 'ext') return col(I3, step)
  const before = pose('int', rpy, [step > 0 ? 1 : 0, step > 1 ? 1 : 0, 0])
  return col(before, step)
}

/** which step is moving at second t, and how far each step has gone, for steps that start at `starts` and last `dur` */
function steps(t: number, starts: number[], dur: number) {
  const done = starts.map((s) => Math.min(1, Math.max(0, (t - s) / dur)))
  const eased = done.map((d) => d * d * (3 - 2 * d))
  const moving = done.findIndex((d) => d > 0 && d < 1)
  return { eased, moving }
}

function quat(m: M3) {
  const m4 = new THREE.Matrix4().set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1)
  return new THREE.Quaternion().setFromRotationMatrix(m4)
}

const fmt = (v: number[]) => `(${v.map((x) => (Math.abs(x) < 0.005 ? '0' : x.toFixed(2).replace('-', '−'))).join(', ')})`

// ---------- 3D building blocks ----------

function Arrow({ dir, color, length = 1, r = 0.028, opacity = 1 }: { dir: number[]; color: string; length?: number; r?: number; opacity?: number }) {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dir[0], dir[1], dir[2]).normalize())
  return (
    <group quaternion={q}>
      <mesh position={[0, length * 0.41, 0]}>
        <cylinderGeometry args={[r, r, length * 0.82, 16]} />
        <meshStandardMaterial color={color} transparent opacity={opacity} />
      </mesh>
      <mesh position={[0, length * 0.91, 0]}>
        <coneGeometry args={[r * 2.8, length * 0.18, 24]} />
        <meshStandardMaterial color={color} transparent opacity={opacity} />
      </mesh>
    </group>
  )
}

/** the tool frame: a schematic gripper (body behind the frame, fingers along +z) and its x, y, z axes */
function Tool({ m, opacity = 1 }: { m: M3; opacity?: number }) {
  return (
    <group quaternion={quat(m)}>
      <mesh position={[0, 0, -0.42]}>
        <boxGeometry args={[0.32, 0.5, 0.5]} />
        <meshStandardMaterial color="#475569" transparent opacity={0.6 * opacity} />
      </mesh>
      {[-0.17, 0.17].map((y) => (
        <mesh key={y} position={[0, y, 0.15]}>
          <boxGeometry args={[0.08, 0.06, 0.3]} />
          <meshStandardMaterial color="#94a3b8" transparent opacity={0.85 * opacity} />
        </mesh>
      ))}
      <Arrow dir={[1, 0, 0]} color={C.red} length={1.15} opacity={opacity} />
      <Arrow dir={[0, 1, 0]} color={C.green} length={1.15} opacity={opacity} />
      <Arrow dir={[0, 0, 1]} color={C.blue} length={1.15} opacity={opacity} />
    </group>
  )
}

/** the fixed world axes, thin and faint, longer than the tool's so both read from one origin */
function WorldAxes() {
  return (
    <>
      <Arrow dir={[1, 0, 0]} color={C.red} length={1.9} r={0.012} opacity={0.32} />
      <Arrow dir={[0, 1, 0]} color={C.green} length={1.9} r={0.012} opacity={0.32} />
      <Arrow dir={[0, 0, 1]} color={C.blue} length={1.9} r={0.012} opacity={0.32} />
    </>
  )
}

/** a line through the origin along the axis being turned about */
function TurnAxis({ dir, color }: { dir: number[]; color: string }) {
  const v = new THREE.Vector3(dir[0], dir[1], dir[2]).normalize()
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v)
  return (
    <group quaternion={q}>
      <mesh>
        <cylinderGeometry args={[0.03, 0.03, 4.4, 12]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.6} transparent opacity={0.8} />
      </mesh>
    </group>
  )
}

/** a closed polyline, e.g. the circle the tool z tip draws */
function Loop({ points, color }: { points: number[][]; color: string }) {
  const geom = new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])))
  const line = new THREE.LineLoop(geom, new THREE.LineDashedMaterial({ color, dashSize: 0.06, gapSize: 0.05 }))
  line.computeLineDistances()
  return <primitive object={line} />
}

function Aim({ eye }: { eye: number[] }) {
  const { camera } = useThree()
  camera.up.set(0, 0, 1)
  camera.position.set(eye[0], eye[1], eye[2])
  camera.lookAt(0, 0, -0.1)
  camera.updateProjectionMatrix()
  return null
}

const EYE = [3.2, -4.1, 2.45]

function Stage({ w, h, eye = EYE, children }: { w: number; h: number; eye?: number[]; children: ReactNode }) {
  return (
    <ThreeCanvas width={w} height={h} camera={{ fov: 30 }} gl={{ antialias: true }}>
      <Aim eye={eye} />
      <ambientLight intensity={0.75} />
      <directionalLight position={[3, -4, 6]} intensity={1.7} />
      <gridHelper args={[6, 12, '#22304a', '#131c30']} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -1.35]} />
      <WorldAxes />
      {children}
    </ThreeCanvas>
  )
}

// ---------- 2D building blocks ----------

function Head({ children, color = C.text, size = 30 }: { children: ReactNode; color?: string; size?: number }) {
  return (
    <Label color={color} size={size} weight={600}>
      {children}
    </Label>
  )
}

function Legend({ x, y }: { x: number; y: number }) {
  const item = (color: string, text: string) => (
    <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ width: 22, height: 6, borderRadius: 3, background: color }} />
      {text}
    </span>
  )
  return (
    <div style={{ position: 'absolute', left: x, top: y, display: 'flex', gap: 22, fontSize: 21, color: C.muted }}>
      {item(C.red, '끝단 x')}
      {item(C.green, '끝단 y')}
      {item(C.blue, '끝단 z')}
      <span style={{ color: C.dim }}>옅은 화살표: world 축</span>
    </div>
  )
}

function Chip({ children, color = C.accent, mono = false }: { children: ReactNode; color?: string; mono?: boolean }) {
  return (
    <span style={{ display: 'inline-block', padding: '8px 18px', borderRadius: 999, border: `1.5px solid ${color}77`, background: `${color}14`, color, fontSize: 24, fontWeight: 600, fontFamily: mono ? MONO : undefined, whiteSpace: 'nowrap' }}>
      {children}
    </span>
  )
}

const L = { x: 64, y: 140, w: 880, h: 620 }
const R = { x: 976, y: 140, w: 880, h: 620 }

function TwoStages({ left, right, leftTitle, rightTitle, below }: { left: ReactNode; right: ReactNode; leftTitle: ReactNode; rightTitle: ReactNode; below?: [ReactNode, ReactNode] }) {
  return (
    <>
      {(
        [
          [L, leftTitle, left, below?.[0]],
          [R, rightTitle, right, below?.[1]],
        ] as [typeof L, ReactNode, ReactNode, ReactNode][]
      ).map(([b, title, stage, note], i) => {
        return (
          <Panel key={i} x={b.x} y={b.y} w={b.w} h={b.h}>
            <div style={{ position: 'absolute', left: 30, top: 22 }}>{title}</div>
            <div style={{ position: 'absolute', left: 0, top: 40 }}>{stage}</div>
            {note ? <div style={{ position: 'absolute', left: 30, right: 30, bottom: 18 }}>{note}</div> : null}
          </Panel>
        )
      })}
      <Legend x={L.x + 6} y={L.y + L.h + 16} />
    </>
  )
}

// ---------- scenes ----------

function Intro() {
  const t = useSec()
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ display: 'grid', justifyItems: 'center', gap: 24, marginTop: -60 }}>
        <Appear at={0.2}>
          <Label mono color={C.accent} size={28} weight={600} style={{ letterSpacing: '0.18em' }}>
            KINEMATICS, EULER ANGLES
          </Label>
        </Appear>
        <Appear at={0.5} dy={30}>
          <div style={{ fontFamily: MONO, fontSize: 104, fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.05 }}>Euler Angle Conventions</div>
        </Appear>
        <Appear at={0.8}>
          <div style={{ fontFamily: MONO, fontSize: 34, color: C.muted }}>
            roll, pitch, yaw <span style={{ color: C.accent }}>+ 규약</span> = 자세
          </div>
        </Appear>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 18, marginTop: 30, maxWidth: 1700 }}>
          {script.sections.map((c, i) => (
            <Appear key={c} at={4.4 + i * 0.45}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 24px', borderRadius: 999, border: `1.5px solid ${C.cardEdge}`, background: C.card, fontSize: 28, transform: `scale(${1 + 0.04 * Math.sin(Math.max(0, t - 4.4 - i * 0.45) * 2)})` }}>
                <span style={{ fontFamily: MONO, color: C.accent, fontWeight: 600 }}>{i + 1}</span>
                {c}
              </div>
            </Appear>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  )
}

const RPY = [180, 30, 45]

function Question() {
  const t = useSec()
  const p = prog(t, 1.0, 2.6)
  const ext = pose('ext', RPY, [p, p, p])
  const int = pose('int', RPY, [p, p, p])
  return (
    <AbsoluteFill>
      <TwoStages
        leftTitle={<Head color={C.orange}>소문자 'xyz'</Head>}
        rightTitle={<Head color={C.purple}>대문자 'XYZ'</Head>}
        left={<Stage w={L.w} h={540}><Tool m={ext} /></Stage>}
        right={<Stage w={R.w} h={540}><Tool m={int} /></Stage>}
        below={[
          <Label key="a" size={24} color={C.muted}>roll 180°, pitch 30°, yaw 45°</Label>,
          <Label key="b" size={24} color={C.muted}>roll 180°, pitch 30°, yaw 45°</Label>,
        ]}
      />
      <Appear at={4.2} style={{ position: 'absolute', left: 860, top: 400, width: 200, textAlign: 'center' }}>
        <div style={{ padding: '14px 0', borderRadius: 18, background: C.bg, border: `2px solid ${C.orange}`, fontFamily: MONO, fontSize: 44, fontWeight: 700, color: C.orange }}>107°</div>
      </Appear>
    </AbsoluteFill>
  )
}

function Conventions() {
  const tait = ['xyz', 'xzy', 'yxz', 'yzx', 'zxy', 'zyx']
  const proper = ['xyx', 'xzx', 'yxy', 'yzy', 'zxz', 'zyz']
  const row = (items: string[], at: number, color: string) => (
    <div style={{ display: 'flex', gap: 18 }}>
      {items.map((s, i) => (
        <Appear key={s} at={at + i * 0.25}>
          <div style={{ width: 150, padding: '18px 0', textAlign: 'center', borderRadius: 16, background: C.card, border: `1.5px solid ${color}88`, fontFamily: MONO, fontSize: 36, fontWeight: 600, color }}>{s}</div>
        </Appear>
      ))}
    </div>
  )
  return (
    <AbsoluteFill style={{ alignItems: 'center' }}>
      <div style={{ marginTop: 170, display: 'grid', gap: 26, justifyItems: 'start' }}>
        <Appear at={0.3}>
          <Head>축 순서: 첫 축 3 가지 × 둘째 축 2 가지 × 셋째 축 2 가지 = 12 가지</Head>
        </Appear>
        <Appear at={1.4}>
          <Label color={C.muted} size={26}>Tait-Bryan angle: 세 축이 모두 다름 (roll, pitch, yaw 가 여기)</Label>
        </Appear>
        {row(tait, 1.8, C.blue)}
        <Appear at={3.6}>
          <Label color={C.muted} size={26}>proper Euler angle: 첫 축과 셋째 축이 같음</Label>
        </Appear>
        {row(proper, 4.0, C.green)}
        <Appear at={6.8} style={{ marginTop: 24 }}>
          <div style={{ display: 'flex', gap: 24, alignItems: 'stretch' }}>
            <div style={{ padding: '20px 28px', borderRadius: 18, background: C.card, border: `1.5px solid ${C.orange}`, width: 600, display: 'grid', gap: 8 }}>
              <Head color={C.orange}>extrinsic (소문자 xyz)</Head>
              <Label color={C.muted} size={24}>둘째, 셋째 회전도 처음 그 자리의 고정된 world 축 둘레</Label>
            </div>
            <div style={{ padding: '20px 28px', borderRadius: 18, background: C.card, border: `1.5px solid ${C.purple}`, width: 600, display: 'grid', gap: 8 }}>
              <Head color={C.purple}>intrinsic (대문자 XYZ)</Head>
              <Label color={C.muted} size={24}>둘째, 셋째 회전은 함께 돌아간 끝단 자신의 축 둘레</Label>
            </div>
          </div>
        </Appear>
        <Appear at={14.2}>
          <div style={{ fontFamily: MONO, fontSize: 40, fontWeight: 700 }}>
            12 × 2 = <span style={{ color: C.accent }}>24</span> <span style={{ fontSize: 28, color: C.muted, fontWeight: 500 }}>가지 읽는 법</span>
          </div>
        </Appear>
      </div>
    </AbsoluteFill>
  )
}

/** one side of the step-by-step rotation: the tool turning roll, pitch, yaw in turn, with the axis of the moving step lit */
function Stepper({ conv, rpy, t, starts, dur = 1.8, w, h, eye }: { conv: Conv; rpy: number[]; t: number; starts: number[]; dur?: number; w: number; h: number; eye?: number[] }) {
  const { eased, moving } = steps(t, starts, dur)
  const m = pose(conv, rpy, eased)
  const axisColor = conv === 'ext' ? C.orange : C.purple
  return (
    <Stage w={w} h={h} eye={eye}>
      {moving >= 0 && rpy[moving] !== 0 ? <TurnAxis dir={stepAxis(conv, rpy, moving)} color={axisColor} /> : null}
      <Tool m={m} />
    </Stage>
  )
}

function StepNote({ conv, t, starts, dur = 1.8 }: { conv: Conv; t: number; starts: number[]; dur?: number }) {
  const names = conv === 'ext' ? ['roll: world x 둘레', 'pitch: world y 둘레', 'yaw: world z 둘레'] : ['roll: 끝단 x 둘레', 'pitch: 돌아간 끝단 y 둘레', 'yaw: 또 돌아간 끝단 z 둘레']
  const color = conv === 'ext' ? C.orange : C.purple
  return (
    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
      {names.map((n, i) => {
        const on = t >= starts[i] && t < starts[i] + dur + 0.6
        const done = t >= starts[i]
        return (
          <span key={n} style={{ padding: '6px 14px', borderRadius: 999, fontSize: 21, fontWeight: 600, color: on ? C.bg : done ? color : C.dim, background: on ? color : 'transparent', border: `1.5px solid ${done ? color : C.cardEdge}` }}>
            {i + 1}. {n}
          </span>
        )
      })}
    </div>
  )
}

function ExtInt() {
  const t = useSec()
  const extStarts = [0.9, 2.9, 4.9]
  const intStarts = [7.6, 9.6, 11.6]
  const ext = pose('ext', RPY, [1, 1, 1])
  const int = pose('int', RPY, [1, 1, 1])
  return (
    <AbsoluteFill>
      <TwoStages
        leftTitle={<Head color={C.orange}>extrinsic x → y → z</Head>}
        rightTitle={<Head color={C.purple}>intrinsic X → Y → Z</Head>}
        left={<Stepper conv="ext" rpy={RPY} t={t} starts={extStarts} w={L.w} h={470} />}
        right={<Stepper conv="int" rpy={RPY} t={t} starts={intStarts} w={R.w} h={470} />}
        below={[
          <div key="a" style={{ display: 'grid', gap: 10 }}>
            <StepNote conv="ext" t={t} starts={extStarts} />
            <div style={{ opacity: prog(t, 14.2), fontFamily: MONO, fontSize: 26, color: C.orange }}>R = Rz(yaw) Ry(pitch) Rx(roll)</div>
            <div style={{ opacity: prog(t, 20.6), fontSize: 23, color: C.blue }}>끝단 z = {fmt(col(ext, 2))}</div>
          </div>,
          <div key="b" style={{ display: 'grid', gap: 10 }}>
            <StepNote conv="int" t={t} starts={intStarts} />
            <div style={{ opacity: prog(t, 14.2), fontFamily: MONO, fontSize: 26, color: C.purple }}>R = Rx(roll) Ry(pitch) Rz(yaw)</div>
            <div style={{ opacity: prog(t, 20.6), fontSize: 23, color: C.blue }}>끝단 z = {fmt(col(int, 2))}</div>
          </div>,
        ]}
      />
      <div style={{ position: 'absolute', left: 1450, top: 160, opacity: prog(t, 27.4) }}>
        <Chip color={C.orange}>두 자세 차이 107°</Chip>
      </div>
    </AbsoluteFill>
  )
}

const PauseExt = () => (
  <PauseWrite
    question="(0°, 45°, 0°) 와 (180°, 0°, 45°) 중에서, extrinsic 과 intrinsic 이 같은 자세가 되는 입력은?"
    answer={
      <>
        (0°, 45°, 0°). 축 하나만 쓰면 회전이 하나뿐이라 순서가 상관없다
        <br />
        (180°, 0°, 45°) 는 두 규약의 자세가 90° 다르다
      </>
    }
  />
)

function Small() {
  const t = useSec()
  const rows: [string, number, number][] = [
    ['(10°, 10°, 10°)', 3, 0.6],
    ['(30°, 20°, 10°)', 12, 3.4],
    ['(90°, 30°, 45°)', 76, 7.0],
    ['(180°, 30°, 45°)', 107, 8.6],
    ['(180°, 45°, 90°)', 163, 10.4],
  ]
  const x0 = 520, scale = 1000 / 180
  return (
    <AbsoluteFill>
      <Panel x={64} y={150} w={1792} h={700}>
        <div style={{ position: 'absolute', left: 40, top: 28 }}>
          <Head>같은 입력을 두 규약으로 읽은 두 자세의 차이</Head>
        </div>
        <svg width={1792} height={700}>
          {[0, 90, 180].map((g) => (
            <g key={g}>
              <line x1={x0 + g * scale} y1={110} x2={x0 + g * scale} y2={600} stroke={C.grid} strokeWidth={2} strokeDasharray="6 8" />
              <text x={x0 + g * scale} y={640} textAnchor="middle" fill={C.dim} fontSize={24}>{g}°</text>
            </g>
          ))}
          {rows.map(([name, d, at], i) => {
            const y = 130 + i * 92
            const grow = prog(t, at, 1.2)
            const color = d > 45 ? C.orange : C.green
            return (
              <g key={name} opacity={prog(t, at - 0.2, 0.4)}>
                <text x={x0 - 30} y={y + 40} textAnchor="end" fill={C.text} fontSize={30} fontFamily={MONO}>{name}</text>
                <rect x={x0} y={y + 10} width={Math.max(4, d * scale * grow)} height={44} rx={8} fill={color} opacity={0.85} />
                <text x={x0 + d * scale * grow + 18} y={y + 42} fill={C.text} fontSize={30} fontWeight={600}>{Math.round(d * grow)}°</text>
              </g>
            )
          })}
        </svg>
        <div style={{ position: 'absolute', left: 40, bottom: 26, opacity: prog(t, 13.6) }}>
          <Label color={C.muted} size={26}>작은 각도로만 시험하면 규약을 잘못 골라도 몇 도 차이라 지나치기 쉽다</Label>
        </div>
      </Panel>
    </AbsoluteFill>
  )
}

function Pairs() {
  const t = useSec()
  const card = (head: string, sub: string, color: string, at: number) => (
    <div style={{ opacity: prog(t, at), width: 640, padding: '22px 30px', borderRadius: 20, background: C.card, border: `2px solid ${color}`, display: 'grid', gap: 8 }}>
      <span style={{ fontFamily: MONO, fontSize: 34, fontWeight: 700, color }}>{head}</span>
      <Label color={C.muted} size={24}>{sub}</Label>
    </div>
  )
  const pair = (a: ReactNode, b: ReactNode, mat: string, at: number, color: string) => (
    <div style={{ display: 'grid', justifyItems: 'center', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 36 }}>
        {a}
        <span style={{ fontSize: 56, fontWeight: 700, opacity: prog(t, at) }}>=</span>
        {b}
      </div>
      <div style={{ opacity: prog(t, at + 0.6), fontFamily: MONO, fontSize: 34, color }}>{mat}</div>
    </div>
  )
  return (
    <AbsoluteFill style={{ alignItems: 'center' }}>
      <div style={{ marginTop: 160, display: 'grid', gap: 40, justifyItems: 'center' }}>
        {pair(
          card('intrinsic Z → Y → X', 'yaw, pitch, roll 순서, 끝단 축', C.orange, 0.5),
          card('extrinsic x → y → z', 'roll, pitch, yaw 순서, world 축', C.orange, 6.9),
          'R = Rz(yaw) Ry(pitch) Rx(roll)',
          7.2,
          C.orange,
        )}
        {pair(
          card('intrinsic X → Y → Z', 'roll, pitch, yaw 순서, 끝단 축', C.purple, 9.5),
          card('extrinsic z → y → x', 'yaw, pitch, roll 순서, world 축', C.purple, 10.4),
          'R = Rx(roll) Ry(pitch) Rz(yaw)',
          10.6,
          C.purple,
        )}
        <div style={{ display: 'flex', gap: 30, opacity: prog(t, 13.4) }}>
          <Chip color={C.red}>"ZYX" 만 적힌 문서: 어느 쌍인지 알 수 없음</Chip>
          <span style={{ opacity: prog(t, 20.1) }}>
            <Chip color={C.green} mono>
              Isaac Sim: extrinsic=True (기본) → Rz Ry Rx
            </Chip>
          </span>
        </div>
      </div>
    </AbsoluteFill>
  )
}

const TOP = [1.6, -2.5, 4.6] // a camera high above, so "seen from above" reads directly

function Flip() {
  const t = useSec()
  const rollP = prog(t, 1.0, 3.2)
  const extYaw = prog(t, 7.6, 3.0)
  const intYaw = prog(t, 14.4, 3.0)
  const ext = mul(rz(45 * extYaw), rx(180 * rollP))
  const int = mul(rx(180 * rollP), rz(45 * intYaw))
  const rolling = t > 1.0 && t < 4.2
  return (
    <AbsoluteFill>
      <TwoStages
        leftTitle={<Head color={C.orange}>extrinsic: world z (위쪽) 둘레로 yaw</Head>}
        rightTitle={<Head color={C.purple}>intrinsic: 끝단 z (아래쪽) 둘레로 yaw</Head>}
        left={
          <Stage w={L.w} h={470} eye={TOP}>
            {rolling ? <TurnAxis dir={[1, 0, 0]} color={C.muted} /> : null}
            {t > 7.4 && t < 11 ? <Arrow dir={[0, 0, 1]} color={C.orange} length={2.2} r={0.04} /> : null}
            <Tool m={ext} />
          </Stage>
        }
        right={
          <Stage w={R.w} h={470} eye={TOP}>
            {rolling ? <TurnAxis dir={[1, 0, 0]} color={C.muted} /> : null}
            {t > 14.2 && t < 17.8 ? <Arrow dir={col(int, 2)} color={C.purple} length={2.2} r={0.04} /> : null}
            <Tool m={int} />
          </Stage>
        }
        below={[
          <div key="a" style={{ display: 'grid', gap: 8 }}>
            <Label size={24} color={C.muted}>1. roll 180° (두 규약 같음) 2. yaw +45°</Label>
            <div style={{ opacity: prog(t, 10.6), fontSize: 26, fontWeight: 600, color: C.orange }}>위에서 보아 반시계, 끝단 x = (0.71, 0.71, 0)</div>
          </div>,
          <div key="b" style={{ display: 'grid', gap: 8 }}>
            <Label size={24} color={C.muted}>1. roll 180° (두 규약 같음) 2. yaw +45°</Label>
            <div style={{ opacity: prog(t, 17.4), fontSize: 26, fontWeight: 600, color: C.purple }}>위에서 보아 시계, 끝단 x = (0.71, −0.71, 0)</div>
          </div>,
        ]}
      />
      <div style={{ position: 'absolute', left: R.x + 20, top: R.y + R.h + 8, display: 'flex', gap: 14, opacity: prog(t, 20.6) }}>
        <Chip color={C.orange}>Lite6 joint6 −0.785 rad</Chip>
        <Chip color={C.purple}>+0.785 rad</Chip>
      </div>
    </AbsoluteFill>
  )
}

function Sweep() {
  const t = useSec()
  const extYaw = 60 * prog(t, 7.6, 5.4)
  const intYaw = 60 * prog(t, 14.4, 5.4)
  const ext = pose('ext', [180, 30, extYaw], [1, 1, 1])
  const int = pose('int', [180, 30, intYaw], [1, 1, 1])
  const cone = Array.from({ length: 72 }, (_, i) => apply(rz(i * 5), [-0.5 * 1.15, 0, -0.866 * 1.15]))
  const ghosts = [0, 20, 40, 60]
  const joints = [
    ['extrinsic', '+0.217', '−0.147', '−0.189', '−0.388', '−0.179', '−0.669', C.orange],
    ['intrinsic', '0.000', '0.000', '0.000', '0.000', '0.000', '+1.047', C.purple],
  ]
  return (
    <AbsoluteFill>
      <TwoStages
        leftTitle={<Head color={C.orange}>extrinsic: yaw 는 world z 둘레</Head>}
        rightTitle={<Head color={C.purple}>intrinsic: yaw 는 끝단 z 둘레</Head>}
        left={
          <Stage w={L.w} h={470}>
            {t > 7.2 ? <Loop points={cone} color={C.blue} /> : null}
            {ghosts.filter((g) => g < extYaw - 1).map((g) => (
              <Arrow key={g} dir={col(pose('ext', [180, 30, g], [1, 1, 1]), 2)} color={C.blue} length={1.15} opacity={0.3} />
            ))}
            <Tool m={ext} />
          </Stage>
        }
        right={
          <Stage w={R.w} h={470}>
            {ghosts.filter((g) => g < intYaw - 1).map((g) => (
              <Arrow key={g} dir={col(pose('int', [180, 30, g], [1, 1, 1]), 0)} color={C.red} length={1.15} opacity={0.3} />
            ))}
            <Tool m={int} />
          </Stage>
        }
        below={[
          <div key="a" style={{ fontSize: 26, fontWeight: 600, color: C.orange }}>
            yaw {Math.round(extYaw)}°, 끝단 z = {fmt(col(ext, 2))}
          </div>,
          <div key="b" style={{ fontSize: 26, fontWeight: 600, color: C.purple }}>
            yaw {Math.round(intYaw)}°, 끝단 z = {fmt(col(int, 2))}
          </div>,
        ]}
      />
      <div style={{ position: 'absolute', left: 64, top: 160, opacity: prog(t, 0.6) * (1 - prog(t, 6.8)) }}>
        <Panel x={0} y={0} w={1792} h={150}>
          <div style={{ padding: '30px 40px', display: 'grid', gap: 10 }}>
            <Head>행렬의 맨 왼쪽 각도는 world 축 둘레, 맨 오른쪽 각도는 끝단 축 둘레로 돈다</Head>
            <Label color={C.muted} size={26}>extrinsic Rz Ry Rx 에서 yaw 는 왼쪽 끝, intrinsic Rx Ry Rz 에서 yaw 는 오른쪽 끝</Label>
          </div>
        </Panel>
      </div>
      <div style={{ position: 'absolute', left: 260, top: 380, opacity: prog(t, 21.2) }}>
        <div style={{ padding: '24px 30px', borderRadius: 20, background: C.bg, border: `1.5px solid ${C.cardEdge}`, display: 'grid', gap: 10 }}>
          <Label size={24} color={C.muted}>Lite6, yaw 0° → 60° 의 관절 변화 (rad, 직접 실험)</Label>
          <div style={{ display: 'grid', gridTemplateColumns: '180px repeat(6, 150px)', rowGap: 8, fontFamily: MONO, fontSize: 26 }}>
            <span />
            {['joint1', 'joint2', 'joint3', 'joint4', 'joint5', 'joint6'].map((j) => (
              <span key={j} style={{ color: C.muted, textAlign: 'right' }}>{j}</span>
            ))}
            {joints.map((row) => (
              <Fragment key={row[0]}>
                <span style={{ color: row[7] as string, fontWeight: 600 }}>{row[0]}</span>
                {row.slice(1, 7).map((v, i) => (
                  <span key={`${row[0]}${i}`} style={{ textAlign: 'right', color: i === 5 ? (row[7] as string) : C.text, fontWeight: i === 5 ? 700 : 400 }}>{v}</span>
                ))}
              </Fragment>
            ))}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  )
}

const PauseSweep = () => (
  <PauseWrite
    question="extrinsic x → y → z (R = Rz Ry Rx) 로 자세를 정했다. 끝단을 자기 x 축 둘레로만 조금 돌리려면 어느 각도를 바꿀까?"
    answer={
      <>
        roll. Rz Ry Rx 의 맨 오른쪽이라 바꾸면 오른쪽에 Rx 가 붙고,
        <br />
        오른쪽 곱은 끝단 자신의 x 축 둘레 회전이다
      </>
    }
  />
)

function Wrap() {
  const t = useSec()
  const x0 = 140, x1 = 780, ny = 320
  const at = (v: number) => x0 + ((v + 180) / 360) * (x1 - x0)
  const cx = 1340, cy = 420, r = 230
  const pt = (deg: number, rr = r) => [cx + rr * Math.cos(deg * RAD), cy - rr * Math.sin(deg * RAD)]
  return (
    <AbsoluteFill>
      <Panel x={64} y={150} w={1792} h={700}>
        <svg width={1792} height={700}>
          <g opacity={prog(t, 0.4)}>
            <text x={(x0 + x1) / 2} y={140} textAnchor="middle" fill={C.text} fontSize={32} fontWeight={600}>숫자 줄</text>
            <line x1={x0} y1={ny} x2={x1} y2={ny} stroke={C.muted} strokeWidth={3} />
            {[-180, -90, 0, 90, 180].map((v) => (
              <g key={v}>
                <line x1={at(v)} y1={ny - 12} x2={at(v)} y2={ny + 12} stroke={C.muted} strokeWidth={3} />
                <text x={at(v)} y={ny + 50} textAnchor="middle" fill={C.muted} fontSize={26}>{v}°</text>
              </g>
            ))}
            {[
              [170, C.orange],
              [-170, C.purple],
            ].map(([v, color]) => (
              <g key={v as number}>
                <circle cx={at(v as number)} cy={ny} r={14} fill={color as string} />
                <text x={at(v as number)} y={ny - 30} textAnchor="middle" fill={color as string} fontSize={30} fontWeight={700}>{v}°</text>
              </g>
            ))}
            <text x={(x0 + x1) / 2} y={ny + 130} textAnchor="middle" fill={C.text} fontSize={34} fontWeight={600}>거리 340</text>
          </g>
          <g opacity={prog(t, 2.6)}>
            <text x={cx} y={140} textAnchor="middle" fill={C.text} fontSize={32} fontWeight={600}>원 위의 자세</text>
            <circle cx={cx} cy={cy} r={r} fill="none" stroke={C.muted} strokeWidth={3} />
            {[
              [170, C.orange],
              [-170, C.purple],
            ].map(([v, color]) => {
              const [ex, ey] = pt(v as number)
              const [lx, ly] = pt(v as number, r + 50)
              return (
                <g key={v as number}>
                  <line x1={cx} y1={cy} x2={ex} y2={ey} stroke={color as string} strokeWidth={6} strokeLinecap="round" />
                  <text x={lx} y={ly + 10} textAnchor="middle" fill={color as string} fontSize={30} fontWeight={700}>{v}°</text>
                </g>
              )
            })}
            <path
              d={`M ${pt(170, r - 70).join(' ')} A ${r - 70} ${r - 70} 0 0 1 ${pt(190, r - 70).join(' ')}`}
              fill="none"
              stroke={C.text}
              strokeWidth={4}
              opacity={prog(t, 3.6)}
            />
            <text x={pt(180, r - 110)[0] + 20} y={cy + 10} textAnchor="start" fill={C.text} fontSize={34} fontWeight={700} opacity={prog(t, 3.6)}>20°</text>
          </g>
        </svg>
        <div style={{ position: 'absolute', left: 40, bottom: 30, display: 'flex', gap: 20 }}>
          <span style={{ opacity: prog(t, 7.2) }}>
            <Chip color={C.green}>자세 차이 = 두 자세 사이 회전의 각도</Chip>
          </span>
          <span style={{ opacity: prog(t, 14.2) }}>
            <Chip color={C.blue}>사이를 이을 때는 quaternion slerp</Chip>
          </span>
        </div>
      </Panel>
    </AbsoluteFill>
  )
}

function Test() {
  const t = useSec()
  const rpy = [90, 0, 90]
  const starts = [8.0, 99, 10.4] // pitch is 0: skip it
  const ext = pose('ext', rpy, [1, 0, 1])
  const int = pose('int', rpy, [1, 0, 1])
  return (
    <AbsoluteFill>
      <TwoStages
        leftTitle={<Head color={C.orange}>extrinsic 이면</Head>}
        rightTitle={<Head color={C.purple}>intrinsic 이면</Head>}
        left={<Stepper conv="ext" rpy={rpy} t={t} starts={starts} w={L.w} h={470} />}
        right={<Stepper conv="int" rpy={rpy} t={t} starts={starts} w={R.w} h={470} />}
        below={[
          <div key="a" style={{ opacity: prog(t, 12.4), fontSize: 28, fontWeight: 700, color: C.blue }}>
            끝단 z → {fmt(col(ext, 2))}, world +x
          </div>,
          <div key="b" style={{ opacity: prog(t, 12.4), fontSize: 28, fontWeight: 700, color: C.blue }}>
            끝단 z → {fmt(col(int, 2))}, world −y
          </div>,
        ]}
      />
      <div style={{ position: 'absolute', left: 64, top: 160, opacity: prog(t, 0.5) * (1 - prog(t, 6.6)) }}>
        <Panel x={0} y={0} w={1792} h={210}>
          <div style={{ padding: '28px 40px', display: 'grid', gap: 14 }}>
            <Head>시험 입력 세 단계</Head>
            <Label color={C.text} size={27}>1. (90°, 0°, 0°), (0°, 0°, 90°): 축 하나짜리라 규약은 못 가리고, 단위와 부호만 확인</Label>
            <Label color={C.text} size={27}>2. (90°, 0°, 90°): 끝단 z 의 방향으로 규약 판별 3. 쓸 자세와 비슷한 입력에서 회전 각도로 오차 확인</Label>
          </div>
        </Panel>
      </div>
      <div style={{ position: 'absolute', left: R.x + 20, top: R.y + R.h + 8, display: 'flex', gap: 14, opacity: prog(t, 14.6) * (1 - prog(t, 21.8)) }}>
        <Chip color={C.green} mono>ROS 2 Pose (x, y, z, w)</Chip>
        <Chip color={C.red} mono>Isaac Sim (w, x, y, z)</Chip>
      </div>
      <div style={{ position: 'absolute', left: R.x + 20, top: R.y + R.h + 8, opacity: prog(t, 22.2) }}>
        <Chip color={C.accent}>주고받기는 quaternion, Euler angle 은 사람용</Chip>
      </div>
    </AbsoluteFill>
  )
}

const PauseTest = () => (
  <PauseWrite
    question="문서가 없는 SDK 에 (90°, 0°, 90°) 를 넣었더니 끝단 z 가 world −y 를 향했다. SciPy 의 from_euler 에는 어떤 축 문자열을 줄까?"
    answer={
      <>
        대문자 'XYZ'. 끝단 z 가 (0, −1, 0) 이면 Rx Ry Rz, 곧 intrinsic X → Y → Z
        <br />
        같은 행렬을 소문자로 쓰면 'zyx' 에 각도를 (yaw, pitch, roll) 순서로
      </>
    }
  />
)

function Answer() {
  const items = [
    { tag: script.sections[0], color: C.accent, text: "소문자 'xyz' = Rz Ry Rx (world 축), 대문자 'XYZ' = Rx Ry Rz (끝단 축), (180°, 30°, 45°) 에서 107°", at: 0.6 },
    { tag: script.sections[1], color: C.blue, text: '축 순서를 뒤집고 규약을 맞바꾸면 같은 행렬, 작은 각도에서는 차이가 숨는다', at: 2.6 },
    { tag: script.sections[2], color: C.orange, text: 'roll 180° 뒤 intrinsic 의 yaw 는 반대로 돌고, 끝단 축 둘레라 joint6 하나로 된다', at: 4.6 },
    { tag: script.sections[3], color: C.red, text: '차이는 회전 각도로, 규약은 (90°, 0°, 90°) 시험으로, 주고받기는 quaternion 으로', at: 6.8 },
  ]
  return (
    <AbsoluteFill style={{ alignItems: 'center' }}>
      <div style={{ marginTop: 160, display: 'grid', gap: 20, width: 1600 }}>
        <Appear at={0.2}>
          <Label color={C.muted} size={34}>
            같은 세 숫자가 왜 다른 자세가 되고, 내 도구의 규약은 어떻게 알까?
          </Label>
        </Appear>
        {items.map((it, i) => (
          <Appear key={it.tag} at={it.at}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 28, padding: '20px 34px', borderRadius: 20, background: C.card, border: `1.5px solid ${C.cardEdge}` }}>
              <span style={{ fontFamily: MONO, fontSize: 44, fontWeight: 700, color: it.color, width: 50 }}>{i + 1}</span>
              <div style={{ display: 'grid', gap: 6 }}>
                <span style={{ fontFamily: MONO, fontSize: 26, color: it.color }}>{it.tag}</span>
                <span style={{ fontSize: 31, fontWeight: 600 }}>{it.text}</span>
              </div>
            </div>
          </Appear>
        ))}
      </div>
    </AbsoluteFill>
  )
}

function Outro() {
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ display: 'grid', justifyItems: 'center', gap: 30, marginTop: -60 }}>
        <Appear at={0.2}>
          <Label mono color={C.accent} size={28} weight={600} style={{ letterSpacing: '0.16em' }}>
            NEXT
          </Label>
        </Appear>
        <Appear at={0.6}>
          <div style={{ fontFamily: MONO, fontSize: 60, fontWeight: 600 }}>시뮬레이터 속 로봇 설정</div>
        </Appear>
        <Appear at={1.0}>
          <Label color={C.muted} size={30}>
            로봇 모델 옮기기, 질량과 충돌 모양, 관절 drive, ROS 2 와 MoveIt 2 연결
          </Label>
        </Appear>
        <Appear at={1.6} style={{ marginTop: 50 }}>
          <Label color={C.dim} size={22}>
            강의 원문: gawbi/robotics-roadmap, lessons/euler-conventions (SciPy, tf2, Isaac Sim 6.2, Eigen 문서와 직접 계산)
          </Label>
        </Appear>
      </div>
    </AbsoluteFill>
  )
}

export function EulerConventions() {
  return (
    <LessonVideo
      script={script}
      narration={narration}
      scenes={{
        intro: Intro,
        question: Question,
        conventions: Conventions,
        'ext-int': ExtInt,
        'pause-ext': PauseExt,
        small: Small,
        pairs: Pairs,
        flip: Flip,
        sweep: Sweep,
        'pause-sweep': PauseSweep,
        wrap: Wrap,
        test: Test,
        'pause-test': PauseTest,
        answer: Answer,
        outro: Outro,
      }}
    />
  )
}
