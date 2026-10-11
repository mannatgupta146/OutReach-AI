"use client"

import { useEffect, useState, useRef, useMemo } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { Points, PointMaterial, Environment } from "@react-three/drei"
import * as THREE from "three"
import { LANDING_ORANGE } from "@/lib/brand"
import { createThreeTimer } from "@/lib/threeTimer"

const PARTICLE_COUNT = 15000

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
  const progress = useRef(0)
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

  // Initialize positions with text positions
  const initialPositions = useMemo(() => {
    const pos = new Float32Array(PARTICLE_COUNT * 3)
    pos.set(textPositions)
    return pos
  }, [textPositions])

  useFrame((_state, delta) => {
    if (!pointsRef.current) return

    if (!timerRef.current) {
      timerRef.current = createThreeTimer()
    }
    timerRef.current.update()
    const time = timerRef.current.getElapsed()

    // Smoothly animate progress from 0 (Text) to 1 (Plane)
    const targetProgress = isMorphed ? 1 : 0
    progress.current = THREE.MathUtils.lerp(
      progress.current,
      targetProgress,
      delta * 3.5,
    )

    const pos = pointsRef.current.geometry.attributes.position
      .array as Float32Array

    const p = progress.current

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const tx = textPositions[i * 3]
      const ty = textPositions[i * 3 + 1]
      const tz = textPositions[i * 3 + 2]

      const px = planePositions[i * 3]
      const py = planePositions[i * 3 + 1]
      const pz = planePositions[i * 3 + 2]

      // Add gentle noise/swirl that is stronger when in text mode, and stabilizes in plane mode
      const noiseAmp = (1 - p) * 0.1
      const noiseX = Math.sin(time * 2 + i) * noiseAmp
      const noiseY = Math.cos(time * 2 + i) * noiseAmp
      const noiseZ = Math.sin(time * 1.5 + i) * noiseAmp

      // Magical chaotic scatter during the actual morph transition
      // Math.sin(p * Math.PI) creates a curve that is 0 at start, 1 at middle, and 0 at end
      const morphIntensity = Math.sin(p * Math.PI)
      const scatterX = Math.sin(time * 3 + i * 1.1) * 10 * morphIntensity
      const scatterY = Math.cos(time * 2 + i * 1.3) * 10 * morphIntensity
      const scatterZ = Math.sin(time * 4 + i * 1.7) * 10 * morphIntensity

      // Add an explosion-like arc by pushing Z out based on progress (like a parabola)
      const arcZ = morphIntensity * (Math.random() * 5) // Pops outwards towards camera during morph

      pos[i * 3] = THREE.MathUtils.lerp(tx, px, p) + noiseX + scatterX
      pos[i * 3 + 1] = THREE.MathUtils.lerp(ty, py, p) + noiseY + scatterY
      pos[i * 3 + 2] =
        THREE.MathUtils.lerp(tz, pz, p) + noiseZ + scatterZ + arcZ
    }

    pointsRef.current.geometry.attributes.position.needsUpdate = true

    // Premium Movement: Gentle hover + Interactive Mouse Parallax
    // Create a natural gliding/bobbing motion
    const hoverX = Math.sin(time * 1.2) * 0.1
    const hoverY = Math.sin(time * 0.8) * 0.15
    const hoverZ = Math.sin(time * 1.5) * 0.05

    // Combine hover with mouse cursor tracking for a stunning interactive effect
    let targetRotX = isMorphed ? hoverX - pointer.y * 0.5 : 0
    let targetRotY = isMorphed ? hoverY + pointer.x * 0.6 : 0
    let targetRotZ = isMorphed ? hoverZ - pointer.x * 0.2 : 0

    // MAGICAL INTERACTION: If hovering UI elements, make the plane "look" at them!
    if (isMorphed && activeHover === "logo") {
      targetRotX = -0.4 // Look up
      targetRotY = -0.8 // Look left
      targetRotZ = -0.3 // Bank left
    } else if (isMorphed && activeHover === "button") {
      targetRotX = -0.4 // Look up
      targetRotY = 0.8 // Look right
      targetRotZ = 0.3 // Bank right
    }

    // Faster lerp for snap-to-look interaction
    const lerpSpeed = activeHover !== "none" ? delta * 8 : delta * 3

    pointsRef.current.rotation.x = THREE.MathUtils.lerp(
      pointsRef.current.rotation.x,
      targetRotX,
      lerpSpeed,
    )
    pointsRef.current.rotation.y = THREE.MathUtils.lerp(
      pointsRef.current.rotation.y,
      targetRotY,
      lerpSpeed,
    )
    pointsRef.current.rotation.z = THREE.MathUtils.lerp(
      pointsRef.current.rotation.z,
      targetRotZ,
      lerpSpeed,
    )
  })

  return (
    <Points
      ref={pointsRef}
      positions={initialPositions}
      colors={colors}
      stride={3}
      frustumCulled={false}
      scale={mode === "text-only" ? 0.48 : 1.35}
      position={[0, 0, 0]} // Centered beautifully inside its dedicated column
    >
      <PointMaterial
        transparent
        vertexColors
        size={0.06}
        sizeAttenuation={true}
        depthWrite={false}
        opacity={1}
        blending={THREE.NormalBlending}
      />
    </Points>
  )
}

// === NEW: SCRATCH CARD COVER PARTICLES ===
function CoverParticles() {
  const pointsRef = useRef<THREE.Points>(null)
  const { pointer, viewport, gl } = useThree()

  const hasMovedRef = useRef(false)

  // IMMUTABLE source of truth (never passed to Three.js directly, never mutated)
  const [originalPositions] = useState(() => {
    const arr = new Float32Array(25000 * 3)
    for (let i = 0; i < 25000; i++) {
      arr[i * 3] = (Math.random() - 0.5) * viewport.width * 0.8
      arr[i * 3 + 1] = (Math.random() - 0.5) * viewport.height * 0.6
      arr[i * 3 + 2] = (Math.random() - 0.5) * 1 + 2
    }
    return arr
  })

  // MUTABLE render positions (passed to Three.js and mutated each frame)
  const [renderPositions] = useState(() => new Float32Array(originalPositions))

  const colors = useMemo(() => {
    const arr = new Float32Array(25000 * 3)
    const colorOrange = new THREE.Color(LANDING_ORANGE)
    for (let i = 0; i < 25000; i++) {
      arr[i * 3] = colorOrange.r
      arr[i * 3 + 1] = colorOrange.g
      arr[i * 3 + 2] = colorOrange.b
    }
    return arr
  }, [])

  // Reset the scratch card when scrolling away
  useEffect(() => {
    const handlePointerMove = () => {
      hasMovedRef.current = true
    }
    window.addEventListener("pointermove", handlePointerMove)

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting && pointsRef.current) {
          // Reset the interaction completely
          hasMovedRef.current = false

          const positions = pointsRef.current.geometry.attributes.position
            .array as Float32Array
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

  useFrame((state, delta) => {
    if (!pointsRef.current) return

    // Pointer position mapped to world space coordinates
    const px = (pointer.x * viewport.width) / 2
    const py = (pointer.y * viewport.height) / 2

    const positions = pointsRef.current.geometry.attributes.position
      .array as Float32Array

    for (let i = 0; i < 25000; i++) {
      const ix = originalPositions[i * 3]
      const iy = originalPositions[i * 3 + 1]
      const iz = originalPositions[i * 3 + 2]

      const dx = ix - px
      const dy = iy - py
      const distance = Math.sqrt(dx * dx + dy * dy)

      const cursorRadius = 4
      const strength = 5 // How far particles are pushed

      if (hasMovedRef.current && distance < cursorRadius) {
        // Temporarily displace particle away
        const force = (cursorRadius - distance) / cursorRadius

        // Prevent division by zero
        const safeDistance = distance || 0.001
        const nx = dx / safeDistance
        const ny = dy / safeDistance

        positions[i * 3] = ix + nx * force * strength
        positions[i * 3 + 1] = iy + ny * force * strength
        positions[i * 3 + 2] = iz
      } else {
        // Render at original position
        positions[i * 3] = ix
        positions[i * 3 + 1] = iy
        positions[i * 3 + 2] = iz
      }
    }

    pointsRef.current.geometry.attributes.position.needsUpdate = true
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
        size={0.08}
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
  const [isReady, setIsReady] = useState(false)
  const [isMorphed, setIsMorphed] = useState(mode === "plane-only")

  const textPositionsRef = useRef<Float32Array | null>(null)
  const planePositionsRef = useRef<Float32Array | null>(null)

  useEffect(() => {
    // === PHASE 1: GENERATE TEXT PARTICLES USING 2D CANVAS ===
    const canvas = document.createElement("canvas")
    canvas.width = 1600
    canvas.height = 400
    const ctx = canvas.getContext("2d", { willReadFrequently: true })
    if (!ctx) return

    ctx.fillStyle = "black"
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = "white"
    ctx.font = "900 110px Inter, Roboto, sans-serif" // Reduced slightly to fit longer strings
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"

    // Draw dynamic text lines
    const lines = textString.split("\n")
    if (lines.length === 1) {
      ctx.fillText(lines[0], canvas.width / 2, canvas.height / 2)
    } else {
      ctx.fillText(lines[0], canvas.width / 2, canvas.height / 2 - 70)
      ctx.fillText(lines[1], canvas.width / 2, canvas.height / 2 + 70)
    }

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const data = imgData.data

    const validPoints = []
    // Skip pixels to optimize sampling
    for (let y = 0; y < canvas.height; y += 3) {
      for (let x = 0; x < canvas.width; x += 3) {
        const idx = (y * canvas.width + x) * 4
        if (data[idx] > 128) {
          validPoints.push({
            x: (x - canvas.width / 2) * 0.022, // INCREASED TEXT SCALE
            y: -(y - canvas.height / 2) * 0.022,
            z: (Math.random() - 0.5) * 0.2, // Subtle depth
          })
        }
      }
    }

    const textArr = new Float32Array(PARTICLE_COUNT * 3)
    const planeArr = new Float32Array(PARTICLE_COUNT * 3)

    // === PHASE 2: GENERATE PAPER PLANE PARTICLES ===
    const S = 0.85 // Scale of the plane
    const triangles = [
      // Left Wing (Shifted Y up by +1 to center vertically)
      [
        new THREE.Vector3(0, 1, 5).multiplyScalar(S),
        new THREE.Vector3(-4, 1, -4).multiplyScalar(S),
        new THREE.Vector3(0, 0, -3).multiplyScalar(S),
      ],
      // Right Wing
      [
        new THREE.Vector3(0, 1, 5).multiplyScalar(S),
        new THREE.Vector3(4, 1, -4).multiplyScalar(S),
        new THREE.Vector3(0, 0, -3).multiplyScalar(S),
      ],
      // Left Body
      [
        new THREE.Vector3(0, 1, 5).multiplyScalar(S),
        new THREE.Vector3(0, 0, -3).multiplyScalar(S),
        new THREE.Vector3(0, -1, -4).multiplyScalar(S),
      ],
      // Right Body
      [
        new THREE.Vector3(0, 1, 5).multiplyScalar(S),
        new THREE.Vector3(0, 0, -3).multiplyScalar(S),
        new THREE.Vector3(0, -1, -4).multiplyScalar(S),
      ],
    ]

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      // 1. Assign Text Point
      const pt = validPoints[
        Math.floor(Math.random() * validPoints.length)
      ] || { x: 0, y: 0, z: 0 }
      textArr[i * 3] = pt.x
      textArr[i * 3 + 1] = pt.y
      textArr[i * 3 + 2] = pt.z

      // 2. Assign Plane Point (Barycentric sampling across triangles)
      const tri = triangles[Math.floor(Math.random() * triangles.length)]
      let r1 = Math.random()
      let r2 = Math.random()
      if (r1 + r2 > 1) {
        r1 = 1 - r1
        r2 = 1 - r2
      }

      const px =
        tri[0].x + r1 * (tri[1].x - tri[0].x) + r2 * (tri[2].x - tri[0].x)
      const py =
        tri[0].y + r1 * (tri[1].y - tri[0].y) + r2 * (tri[2].y - tri[0].y)
      const pz =
        tri[0].z + r1 * (tri[1].z - tri[0].z) + r2 * (tri[2].z - tri[0].z)

      planeArr[i * 3] = px
      planeArr[i * 3 + 1] = py
      planeArr[i * 3 + 2] = pz
    }

    textPositionsRef.current = textArr
    planePositionsRef.current = planeArr
    setIsReady(true)
  }, [])

  // NEW INTERACTION: Cinematic Intro Sequence (Automatic Morph)
  // Only runs if mode is 'intro'
  useEffect(() => {
    if (mode === "intro") {
      const timer = setTimeout(() => {
        setIsMorphed(true)
      }, 1500)
      return () => clearTimeout(timer)
    }
  }, [mode])

  if (!isReady) return null

  return (
    <div className="absolute inset-0 z-0 w-full h-full overflow-hidden">
      {/* Canvas */}
      <Canvas
        camera={{ position: [0, 0, 10], fov: 60 }}
        dpr={[1, 1.5]}
        style={{ background: "transparent" }}
      >
        <fog attach="fog" args={["#FCFBF8", 15, 30]} />
        <ambientLight intensity={1.5} />
        <directionalLight position={[10, 20, 10]} intensity={2} />
        <Environment preset="city" />

        <AnimatedParticles
          textPositions={textPositionsRef.current!}
          planePositions={planePositionsRef.current!}
          isMorphed={isMorphed}
          activeHover={activeHover}
          mode={mode}
        />

        {/* Render the scratch-off cover ONLY in the footer section */}
        {mode === "text-only" && <CoverParticles />}
      </Canvas>
    </div>
  )
}
