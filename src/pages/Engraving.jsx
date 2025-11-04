// src/App.jsx — Gravure CSG CLIPPÉE + Échelle texte, Environnement, Ombres internes, Contrôles lumière
import { Canvas } from '@react-three/fiber'
import { OrbitControls, Environment, ContactShadows } from '@react-three/drei'
import * as THREE from 'three'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CSG } from 'three-csg-ts'
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js'
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js'
import { Leva, useControls } from 'leva'
import { Link } from 'react-router-dom'

export default function Engraving() {
  const [showIntro, setShowIntro] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const [hint, setHint] = useState('')
  const [demoRunning, setDemoRunning] = useState(false)
  const [demo, setDemo] = useState(null) // overrides for controls during the demo

  // Auto close intro after 30s
  useEffect(() => {
    if (!showIntro) return
    const t = setTimeout(() => setShowIntro(false), 30000)
    return () => clearTimeout(t)
  }, [showIntro])

  async function runDemo() {
    if (demoRunning) return
    setDemoRunning(true)
    setShowHint(true)
    const sleep = (ms) => new Promise(r => setTimeout(r, ms))

    // Step 1: Intro text
    setHint('Bienvenue ! Voici comment personnaliser votre gravure…')
    await sleep(1600)

    // Step 2: changer taille
    setHint('1/5 — Modifions la taille du texte')
    setDemo((d) => ({ ...d, size: 1.6 }))
    await sleep(1200)

    // Step 3: réduire profondeur
    setHint('2/5 — Affinons la profondeur de gravure')
    setDemo((d) => ({ ...d, depth: 0.02 }))
    await sleep(1200)

    // Step 4: déplacer
    setHint('3/5 — Décalage X / Z pour positionner')
    setDemo((d) => ({ ...d, x: -0.2, z: 0.15 }))
    await sleep(1400)

    // Step 5: changer matériau
    setHint('4/5 — Essayons un matériau métallique')
    setDemo((d) => ({ ...d, materialType: 'metal' }))
    await sleep(1400)

    // Step 6: éclairage & environnement
    setHint('5/5 — Orientez la lumière et l’environnement')
    setDemo((d) => ({ ...d, dirIntensity: 2.6, azimuth: -40, elevation: 35, env: 'studio' }))
    await sleep(1500)

    setHint('Astuce : ouvrez les contrôles à gauche pour tout régler vous‑même !')
    await sleep(1600)

    setShowHint(false)
    // 🔙 restore: clear all overrides so your own Leva values show again
    setDemo(null)
    setDemoRunning(false)
  }

  return (
    <>
      <Leva collapsed={false} />
      {/* Intro Modal */}
      {showIntro && (
        <div style={introStyle}>
          <div style={modalCard}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
              <h3 style={{margin:0}}>Personnalisez votre gravure</h3>
              <button onClick={() => setShowIntro(false)} style={closeBtn}>×</button>
            </div>
            <ul style={{marginTop:'0.75rem'}}>
              <li>Choisissez le <b>texte</b> et sa <b>taille</b>.</li>
              <li>Réglez la <b>profondeur</b> et la <b>position</b> (X/Z).</li>
              <li>Changez le <b>matériau</b> : bois, métal, verre.</li>
              <li>Pilotez les <b>lumières</b> et l’<b>HDRI</b>.</li>
            </ul>
            <div style={{display:'flex',gap:8,marginTop:12}}>
              <button onClick={runDemo} style={primaryBtn}>▶ Lancer la démo</button>
              <button onClick={() => setShowIntro(false)} style={ghostBtn}>Fermer</button>
            </div>
          </div>
        </div>
      )}

      {/* Hint bubble during demo */}
      {showHint && (
        <div style={hintStyle}>{hint}</div>
      )}

      {/* Floating buttons */}
      <div style={fabWrap}>
        <button title="Aide" onClick={() => setShowIntro(true)} style={fabBtn}>?</button>
        <button title="Lecture" onClick={runDemo} disabled={demoRunning} style={{...fabBtn, right: 20, bottom: 90}}>▶</button>
      </div>

      <div style={{ width: '100vw', height: '100vh' }}>
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [0, 5.0, 5.0], fov: 50 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
        >
          <color attach="background" args={[ '#f5f7fb' ]} />

          <SceneLights demo={demo} />
          <EngravedPlaque demo={demo} />

          {/* Sol + ombres */}
          <mesh rotation-x={-Math.PI / 2} position={[0, -0.11, 0]} receiveShadow>
            <planeGeometry args={[12, 12]} />
            <meshStandardMaterial color="#e6e9ef" roughness={0.95} />
          </mesh>
          <ContactShadows opacity={0.55} scale={8} blur={2} far={4} resolution={2048} frames={1} />

          <EnvironmentController demo={demo} />
          <OrbitControls makeDefault enableDamping />
        </Canvas>
        <div style={{position:'fixed', left:16, top:16, zIndex:60}}>
        <Link to="/relief">Aller à la page Relief ➜</Link>
      </div>
      </div>
    </>
  )
}

// Inline styles (simple, remplaçables par ton thème)
const introStyle = {  inset:0, display:'grid', placeItems:'center', background:'rgba(0,0,0,0.35)', zIndex:50 }
const modalCard = { background:'#fff', padding:'16px 18px', borderRadius:12, width:420, boxShadow:'0 10px 30px rgba(0,0,0,0.2)' }
const closeBtn = { border:'none', background:'transparent', fontSize:20, cursor:'pointer' }
const primaryBtn = { padding:'8px 12px', borderRadius:10, border:'1px solid #111', background:'#111', color:'#fff', cursor:'pointer' }
const ghostBtn = { padding:'8px 12px', borderRadius:10, border:'1px solid #ccc', background:'#fff', color:'#111', cursor:'pointer' }
const fabWrap = { position:'fixed', right:20, bottom:20, display:'grid', gap:12, zIndex:40 }
const fabBtn = { width:48, height:48, borderRadius:999, border:'none', background:'#111', color:'#fff', fontSize:20, cursor:'pointer', boxShadow:'0 6px 18px rgba(0,0,0,0.25)' }
const hintStyle = { position:'fixed', left:20, bottom:20, background:'#111', color:'#fff', padding:'10px 12px', borderRadius:10, zIndex:45, maxWidth:380 }

function SceneLights({ demo }){
  const { hemi, dirIntensity, azimuth, elevation } = useControls('Lumière', {
    hemi: { value: 0.45, min: 0, max: 2, step: 0.01, label: 'Hémisphère' },
    dirIntensity: { value: 2.8, min: 0, max: 5, step: 0.05, label: 'Directionnelle' },
    azimuth: { value: -51, min: -180, max: 180, step: 1, label: 'Azimut (°)' },
    elevation: { value: 35, min: 5, max: 85, step: 1, label: 'Élévation (°)' },
  })

  // Overrides during demo
  const H = demo?.hemi ?? hemi
  const D = demo?.dirIntensity ?? dirIntensity
  const AZ = demo?.azimuth ?? azimuth
  const EL = demo?.elevation ?? elevation

  const r = 6
  const phi = THREE.MathUtils.degToRad(90 - EL)
  const theta = THREE.MathUtils.degToRad(AZ)
  const x = r * Math.sin(phi) * Math.cos(theta)
  const y = r * Math.cos(phi)
  const z = r * Math.sin(phi) * Math.sin(theta)

  return (
    <>
      <hemisphereLight intensity={H} groundColor={new THREE.Color('#777')} />
      <directionalLight
        position={[x, y, z]}
        castShadow
        intensity={D}
        shadow-mapSize-width={4096}
        shadow-mapSize-height={4096}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-bias={-0.0002}
        shadow-normalBias={0.02}
      />
    </>
  )
}

function EnvironmentController({ demo }){
  const { env } = useControls('Environnement', {
    env: { value: 'apartment', options: ['city','apartment','park','sunset','dawn','night','warehouse','forest','studio'], label: 'HDRI' }
  })
  const E = demo?.env ?? env
  return <Environment preset={E} />
}

function EngravedPlaque({ demo }) {
  const meshRef = useRef()
  const [font, setFont] = useState(null)
  const [engravedGeometry, setEngravedGeometry] = useState(null)

  const { text, size, depth, x, z, materialType } = useControls('Gravure', {
    text: { value: 'Gravez-moi !', label: 'Texte' },
    size: { value: 0.83, min: 0.4, max: 3, step: 0.01, label: 'Taille texte' },
    depth: { value: 0.02, min: 0.005, max: 0.15, step: 0.001, label: 'Profondeur' },
    x: { value: -0.02, min: -1.0, max: 1.0, step: 0.001, label: 'Décalage X' },
    z: { value: 0.0, min: -0.8, max: 0.8, step: 0.001, label: 'Décalage Z' },
    materialType: { value: 'wood', options: { Bois: 'wood', Métal: 'metal', Verre: 'glass' }, label: 'Matériau' },
  })

  // Overrides during demo
  const T = demo?.text ?? text
  const S = demo?.size ?? size
  const DEP = demo?.depth ?? depth
  const X = demo?.x ?? x
  const Z = demo?.z ?? z
  const MAT = demo?.materialType ?? materialType

  const PLAQUE = { width: 3, thickness: 0.2, height: 2 }
  const TOP_Y = PLAQUE.thickness / 2
  const EPS = 0.0005

  useEffect(() => {
    new FontLoader().load(
      'https://threejs.org/examples/fonts/helvetiker_regular.typeface.json',
      setFont
    )
  }, [])

  useEffect(() => {
    if (!font) return

    const plaqueGeom = new THREE.BoxGeometry(PLAQUE.width, PLAQUE.thickness, PLAQUE.height, 64, 1, 64)
    const plaqueMesh = new THREE.Mesh(plaqueGeom)
    plaqueMesh.castShadow = true
    plaqueMesh.receiveShadow = true

    const baseSize = 0.35
    const textGeom = new TextGeometry(T, {
      font,
      size: baseSize,
      height: Math.max(DEP * 2, 0.1),
      curveSegments: 6,
      bevelEnabled: false,
    })
    textGeom.center()
    textGeom.scale(baseSize * S / baseSize, baseSize * S / baseSize,1)
    textGeom.rotateX(-Math.PI / 2)
    textGeom.translate(X, TOP_Y - DEP / 2 + EPS, Z)
    const textMesh = new THREE.Mesh(textGeom)

    const slabGeom = new THREE.BoxGeometry(PLAQUE.width + 1, DEP, PLAQUE.height + 1)
    slabGeom.translate(0, TOP_Y - DEP / 2 + EPS, 0)
    const slabMesh = new THREE.Mesh(slabGeom)

    const limitedCutter = CSG.intersect(textMesh, slabMesh)
    const csgResult = CSG.subtract(plaqueMesh, limitedCutter)

    setEngravedGeometry(csgResult.geometry)
  }, [font, T, S, DEP, X, Z])

  const material = useMemo(() => {
    switch (MAT) {
      case 'metal':
        return new THREE.MeshStandardMaterial({ color: 0xb0b0b0, metalness: 1, roughness: 0.35, envMapIntensity: 1.1 })
      case 'glass':
        return new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 0.92, thickness: 0.25, ior: 1.5 })
      default: {
        const tex = new THREE.TextureLoader().load('https://threejs.org/examples/textures/hardwood2_diffuse.jpg')
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping
        tex.repeat.set(2, 1.6)
        const normal = new THREE.TextureLoader().load('https://threejs.org/examples/textures/hardwood2_normal.jpg')
        normal.wrapS = normal.wrapT = THREE.RepeatWrapping
        normal.repeat.set(2, 1.6)
        return new THREE.MeshStandardMaterial({ map: tex, normalMap: normal, roughness: 0.85, metalness: 0 })
      }
    }
  }, [MAT])

  if (!engravedGeometry) return null

    return (
      <mesh
        ref={meshRef}
        geometry={engravedGeometry}
        material={material}
        castShadow
        receiveShadow
        
      />
    )
  }
