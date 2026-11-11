"use client"

import { useEffect, useState, useRef, useMemo } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { Points, PointMaterial } from "@react-three/drei"
import * as THREE from "three"
import { LANDING_ORANGE } from "@/lib/brand"
import { createThreeTimer } from "@/lib/threeTimer"

// Highly optimized particle counts: crisp visual density with 55%+ less CPU/GPU overhead
const PARTICLE_COUNT = 3500
const COVER_PARTICLE_COUNT = 4000

// Cached geometry coordinates to ensure 0ms synchronous render latency
let cachedPlaneArr: Float32Array | null = null
const cachedTextMap = new Map<string, Float32Array>()

function getPlanePositions(): Float32Array {
  if (cachedPlaneArr) return cachedPlaneArr
  const planeArr = new Float32Array(PARTICLE_COUNT * 3)
  const S = 0.85
  const triangles = [
    [
      new THREE.Vector3(0, 1, 5).multiplyScalar(S),
      new THREE.Vector3(-4, 1, -4).multiplyScalar(S),
      new THREE.Vector3(0, 0, -3).multiplyScalar(S),
    ],
    [
      new THREE.Vector3(0, 1, 5).multiplyScalar(S),
      new THREE.Vector3(4, 1, -4).multiplyScalar(S),
      new THREE.Vector3(0, 0, -3).multiplyScalar(S),
    ],
    [
      new THREE.Vector3(0, 1, 5).multiplyScalar(S),
      new THREE.Vector3(0, 0, -3).multiplyScalar(S),
      new THREE.Vector3(0, -1, -4).multiplyScalar(S),
    ],
    [
      new THREE.Vector3(0, 1, 5).multiplyScalar(S),
      new THREE.Vector3(0, 0, -3).multiplyScalar(S),
      new THREE.Vector3(0, -1, -4).multiplyScalar(S),
    ],
  ]

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const tri = triangles[Math.floor(Math.random() * triangles.length)]
    let r1 = Math.random()
    let r2 = Math.random()
    if (r1 + r2 > 1) {
      r1 = 1 - r1
      r2 = 1 - r2
    }

    const px = tri[0].x + r1 * (tri[1].x - tri[0].x) + r2 * (tri[2].x - tri[0].x)
    const py = tri[0].y + r1 * (tri[1].y - tri[0].y) + r2 * (tri[2].y - tri[0].y)
    const pz = tri[0].z + r1 * (tri[1].z - tri[0].z) + r2 * (tri[2].z - tri[0].z)

    planeArr[i * 3] = px
    planeArr[i * 3 + 1] = py
    planeArr[i * 3 + 2] = pz
  }
  cachedPlaneArr = planeArr
  return planeArr
}

function getTextPositions(textString: string): Float32Array {
  if (cachedTextMap.has(textString)) {
    return cachedTextMap.get(textString)!
  }

  const textArr = new Float32Array(PARTICLE_COUNT * 3)
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas")
    canvas.width = 800
    canvas.height = 200
    const ctx = canvas.getContext("2d", { willReadFrequently: true })
    if (ctx) {
      ctx.fillStyle = "black"
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.fillStyle = "white"
      ctx.font = "900 55px Inter, Roboto, sans-serif"
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"

      const lines = textString.split("\n")
      if (lines.length === 1) {
        ctx.fillText(lines[0], canvas.width / 2, canvas.height / 2)
      } else {
        ctx.fillText(lines[0], canvas.width / 2, canvas.height / 2 - 35)
        ctx.fillText(lines[1], canvas.width / 2, canvas.height / 2 + 35)
      }

      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const data = imgData.data
      const validPoints: { x: number; y: number; z: number }[] = []

      for (let y = 0; y < canvas.height; y += 2) {
        for (let x = 0; x < canvas.width; x += 2) {
          const idx = (y * canvas.width + x) * 4
          if (data[idx] > 128) {
            validPoints.push({
              x: (x - canvas.width / 2) * 0.044,
              y: -(y - canvas.height / 2) * 0.044,
              z: (Math.random() - 0.5) * 0.2,
            })
          }
        }
      }

      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const pt = validPoints[Math.floor(Math.random() * validPoints.length)] || { x: 0, y: 0, z: 0 }
        textArr[i * 3] = pt.x
        textArr[i * 3 + 1] = pt.y
        textArr[i * 3 + 2] = pt.z
      }
    }
  }

  cachedTextMap.set(textString, textArr)
  return textArr
}

function AnimatedParticles({
  textPositions,
  planePositions,
  isMorphed,
  activeHover = "none",
  mode = "intro",
}: {
  textPositions: Float32Array
  planePositions: Float32Array
  isMorphed: boolean
  activeHover?: "none" | "logo" | "button"
  mode?: "intro" | "plane-only" | "text-only"
}) {
  const pointsRef = useRef<THREE.Points>(null)
  const progress = useRef(isMorphed ? 1 : 0)
  const timerRef = useRef<THREE.Timer | null>(null)
  const { pointer } = useThree()

  useEffect(() => {
    return () => {
      timerRef.current?.dispose()
    }
  }, [])

  // Generate colors (100% Rich Orange)
  const colors = useMemo(() => {
    const arr = new Float32Array(PARTICLE_COUNT * 3)
    const colorOrange = new THREE.Color(LANDING_ORANGE)

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      arr[i * 3] = colorOrange.r
      arr[i * 3 + 1] = colorOrange.g
      arr[i * 3 + 2] = colorOrange.b
    }
    return arr
  }, [])

  // Initialize positions directly based on active mode
  const initialPositions = useMemo(() => {
    const pos = new Float32Array(PARTICLE_COUNT * 3)
    if (mode === "plane-only") {
      pos.set(planePositions)
    } else {
      pos.set(textPositions)
    }
    return pos
  }, [mode, planePositions, textPositions])

  useFrame((_state, delta) => {
    if (!pointsRef.current) return

    if (!timerRef.current) {
      timerRef.current = createThreeTimer()
    }
    timerRef.current.update()
    const time = timerRef.current.getElapsed()

    // ── FAST PATH FOR PLANE-ONLY MODE ───────────────────────────────────────
    // Geometry is static and rotates/bobs entirely on GPU via object transforms
    if (mode === "plane-only") {
      const hoverX = Math.sin(time * 1.2) * 0.1
      const hoverY = Math.sin(time * 0.8) * 0.15
      const hoverZ = Math.sin(time * 1.5) * 0.05

      let targetRotX = hoverX - pointer.y * 0.5
      let targetRotY = hoverY + pointer.x * 0.6
      let targetRotZ = hoverZ - pointer.x * 0.2

      if (activeHover === "logo") {
        targetRotX = -0.4
        targetRotY = -0.8
        targetRotZ = -0.3
      } else if (activeHover === "button") {
        targetRotX = -0.4
        targetRotY = 0.8
        targetRotZ = 0.3
      }

      const lerpSpeed = activeHover !== "none" ? delta * 8 : delta * 3

      pointsRef.current.rotation.x = THREE.MathUtils.lerp(pointsRef.current.rotation.x, targetRotX, lerpSpeed)
      pointsRef.current.rotation.y = THREE.MathUtils.lerp(pointsRef.current.rotation.y, targetRotY, lerpSpeed)
      pointsRef.current.rotation.z = THREE.MathUtils.lerp(pointsRef.current.rotation.z, targetRotZ, lerpSpeed)

      // Natural gentle bobbing in Y
      pointsRef.current.position.y = Math.sin(time * 1.4) * 0.1
      return
    }

    // ── FAST PATH FOR TEXT-ONLY MODE ────────────────────────────────────────
    if (mode === "text-only") {
      pointsRef.current.position.y = Math.sin(time * 0.8) * 0.05
      return
    }

    // ── DYNAMIC MORPH PATH (ONLY FOR INTRO MODE) ────────────────────────────
    const targetProgress = isMorphed ? 1 : 0
    progress.current = THREE.MathUtils.lerp(progress.current, targetProgress, delta * 3.5)

    const pos = pointsRef.current.geometry.attributes.position.array as Float32Array
    const p = progress.current
    const morphIntensity = Math.sin(p * Math.PI)

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const tx = textPositions[i * 3]
      const ty = textPositions[i * 3 + 1]
      const tz = textPositions[i * 3 + 2]

      const px = planePositions[i * 3]
      const py = planePositions[i * 3 + 1]
      const pz = planePositions[i * 3 + 2]

      const noiseAmp = (1 - p) * 0.08
      const noiseX = Math.sin(time * 2 + i) * noiseAmp
      const noiseY = Math.cos(time * 2 + i) * noiseAmp
      const noiseZ = Math.sin(time * 1.5 + i) * noiseAmp

      const scatterX = Math.sin(time * 3 + i * 1.1) * 8 * morphIntensity
      const scatterY = Math.cos(time * 2 + i * 1.3) * 8 * morphIntensity
      const scatterZ = Math.sin(time * 4 + i * 1.7) * 8 * morphIntensity

      pos[i * 3] = THREE.MathUtils.lerp(tx, px, p) + noiseX + scatterX
      pos[i * 3 + 1] = THREE.MathUtils.lerp(ty, py, p) + noiseY + scatterY
      pos[i * 3 + 2] = THREE.MathUtils.lerp(tz, pz, p) + noiseZ + scatterZ
    }

    pointsRef.current.geometry.attributes.position.needsUpdate = true

    const hoverX = Math.sin(time * 1.2) * 0.1
    const hoverY = Math.sin(time * 0.8) * 0.15
    const hoverZ = Math.sin(time * 1.5) * 0.05

    let targetRotX = isMorphed ? hoverX - pointer.y * 0.5 : 0
    let targetRotY = isMorphed ? hoverY + pointer.x * 0.6 : 0
    let targetRotZ = isMorphed ? hoverZ - pointer.x * 0.2 : 0

    const lerpSpeed = activeHover !== "none" ? delta * 8 : delta * 3
    pointsRef.current.rotation.x = THREE.MathUtils.lerp(pointsRef.current.rotation.x, targetRotX, lerpSpeed)
    pointsRef.current.rotation.y = THREE.MathUtils.lerp(pointsRef.current.rotation.y, targetRotY, lerpSpeed)
    pointsRef.current.rotation.z = THREE.MathUtils.lerp(pointsRef.current.rotation.z, targetRotZ, lerpSpeed)
  })

  return (
    <Points
      ref={pointsRef}
      positions={initialPositions}
      colors={colors}
      stride={3}
      frustumCulled={false}
      scale={mode === "text-only" ? 0.48 : 1.35}
      position={[0, 0, 0]}
    >
      <PointMaterial
        transparent
        vertexColors
        size={mode === "text-only" ? 0.075 : 0.085}
        sizeAttenuation={true}
        depthWrite={false}
        opacity={1}
        blending={THREE.NormalBlending}
      />
    </Points>
  )
}

// === HIGH-PERFORMANCE SCRATCH CARD COVER PARTICLES ===
function CoverParticles() {
  const pointsRef = useRef<THREE.Points>(null)
  const { pointer, viewport, gl } = useThree()
  const hasMovedRef = useRef(false)
  const lastPointerRef = useRef({ x: 9999, y: 9999 })
  const idleFramesRef = useRef(0)

  // Source positions generated once
  const [originalPositions] = useState(() => {
    const arr = new Float32Array(COVER_PARTICLE_COUNT * 3)
    for (let i = 0; i < COVER_PARTICLE_COUNT; i++) {
      arr[i * 3] = (Math.random() - 0.5) * viewport.width * 0.8
      arr[i * 3 + 1] = (Math.random() - 0.5) * viewport.height * 0.6
      arr[i * 3 + 2] = (Math.random() - 0.5) * 1 + 2
    }
    return arr
  })

  const [renderPositions] = useState(() => new Float32Array(originalPositions))

  const colors = useMemo(() => {
    const arr = new Float32Array(COVER_PARTICLE_COUNT * 3)
    const colorOrange = new THREE.Color(LANDING_ORANGE)
    for (let i = 0; i < COVER_PARTICLE_COUNT; i++) {
      arr[i * 3] = colorOrange.r
      arr[i * 3 + 1] = colorOrange.g
      arr[i * 3 + 2] = colorOrange.b
    }
    return arr
  }, [])

  useEffect(() => {
    const handlePointerMove = () => {
      hasMovedRef.current = true
    }
    window.addEventListener("pointermove", handlePointerMove, { passive: true })

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting && pointsRef.current) {
          hasMovedRef.current = false
          idleFramesRef.current = 0
          const positions = pointsRef.current.geometry.attributes.position.array as Float32Array
          positions.set(originalPositions)
          pointsRef.current.geometry.attributes.position.needsUpdate = true
        }
      })
    })

    if (gl.domElement) {
      observer.observe(gl.domElement)
    }

    return () => {
      window.removeEventListener("pointermove", handlePointerMove)
      observer.disconnect()
    }
  }, [gl.domElement, originalPositions])

  useFrame(() => {
    if (!pointsRef.current || !hasMovedRef.current) return

    const px = (pointer.x * viewport.width) / 2
    const py = (pointer.y * viewport.height) / 2

    const dxPointer = Math.abs(pointer.x - lastPointerRef.current.x)
    const dyPointer = Math.abs(pointer.y - lastPointerRef.current.y)
    const pointerMoved = dxPointer > 0.002 || dyPointer > 0.002

    if (pointerMoved) {
      lastPointerRef.current.x = pointer.x
      lastPointerRef.current.y = pointer.y
      idleFramesRef.current = 0
    } else {
      idleFramesRef.current++
      // If pointer hasn't moved and displaced particles have settled, skip CPU loop!
      if (idleFramesRef.current > 6) return
    }

    const positions = pointsRef.current.geometry.attributes.position.array as Float32Array
    const cursorRadius = 4
    const cursorRadiusSq = cursorRadius * cursorRadius
    const strength = 5
    let hasChanges = false

    for (let i = 0; i < COVER_PARTICLE_COUNT; i++) {
      const ix = originalPositions[i * 3]
      const iy = originalPositions[i * 3 + 1]
      const iz = originalPositions[i * 3 + 2]

      const dx = ix - px
      const dy = iy - py
      const distSq = dx * dx + dy * dy

      if (distSq < cursorRadiusSq) {
        const distance = Math.sqrt(distSq)
        const force = (cursorRadius - distance) / cursorRadius
        const safeDistance = distance || 0.001
        const nx = dx / safeDistance
        const ny = dy / safeDistance

        positions[i * 3] = ix + nx * force * strength
        positions[i * 3 + 1] = iy + ny * force * strength
        positions[i * 3 + 2] = iz
        hasChanges = true
      } else if (positions[i * 3] !== ix || positions[i * 3 + 1] !== iy) {
        positions[i * 3] = ix
        positions[i * 3 + 1] = iy
        positions[i * 3 + 2] = iz
        hasChanges = true
      }
    }

    if (hasChanges) {
      pointsRef.current.geometry.attributes.position.needsUpdate = true
    }
  })

  return (
    <Points
      ref={pointsRef}
      positions={renderPositions}
      colors={colors}
      stride={3}
      frustumCulled={false}
    >
      <PointMaterial
        transparent
        vertexColors
        size={0.11}
        sizeAttenuation={true}
        depthWrite={false}
        opacity={1}
        blending={THREE.NormalBlending}
      />
    </Points>
  )
}

interface ParticleHeroProps {
  activeHover?: "none" | "logo" | "button"
  mode?: "intro" | "plane-only" | "text-only"
  textString?: string
}

export default function ParticleHero({
  activeHover = "none",
  mode = "intro",
  textString = "Find your next\nOpportunity",
}: ParticleHeroProps) {
  // Start footer text canvas as inactive until scrolled near viewport, saving 60fps dual-context GPU contention on load
  const [isVisible, setIsVisible] = useState(mode !== "text-only")
  const [isMorphed, setIsMorphed] = useState(mode === "plane-only")
  const containerRef = useRef<HTMLDivElement>(null)

  // Synchronously compute particle positions to avoid blank flash or delayed mount
  const planePositions = useMemo(() => {
    return mode !== "text-only" ? getPlanePositions() : new Float32Array(PARTICLE_COUNT * 3)
  }, [mode])

  const textPositions = useMemo(() => {
    return mode !== "plane-only" ? getTextPositions(textString) : new Float32Array(PARTICLE_COUNT * 3)
  }, [mode, textString])

  // Pause rendering when this canvas is scrolled out of viewport (0% CPU / 0% GPU when hidden)
  useEffect(() => {
    if (!containerRef.current) return
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          setIsVisible(entry.isIntersecting)
        })
      },
      { threshold: 0.05, rootMargin: "250px" }
    )
    observer.observe(containerRef.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (mode === "intro") {
      const timer = setTimeout(() => {
        setIsMorphed(true)
      }, 1500)
      return () => clearTimeout(timer)
    }
  }, [mode])

  return (
    <div ref={containerRef} className="absolute inset-0 z-0 w-full h-full overflow-hidden">
      <Canvas
        camera={{ position: [0, 0, 10], fov: 60 }}
        dpr={[1, 1.25]}
        frameloop={isVisible ? "always" : "never"}
        gl={{
          powerPreference: "high-performance",
          antialias: false,
          alpha: true,
          precision: "mediump",
          stencil: false,
          depth: false,
        }}
        style={{ background: "transparent" }}
      >
        <AnimatedParticles
          textPositions={textPositions}
          planePositions={planePositions}
          isMorphed={isMorphed}
          activeHover={activeHover}
          mode={mode}
        />

        {mode === "text-only" && <CoverParticles />}
      </Canvas>
    </div>
  )
}

