import React, { useEffect, useRef } from 'react'

interface AuroraOrb {
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  hue: string
}

export const MatrixBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let ctx: CanvasRenderingContext2D | null = null
    try {
      ctx = canvas.getContext('2d')
    } catch {
      ctx = null
    }
    if (!ctx) return

    let width = window.innerWidth
    let height = window.innerHeight
    canvas.width = width
    canvas.height = height

    const handleResize = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = width
      canvas.height = height
    }
    window.addEventListener('resize', handleResize)

    const orbs: AuroraOrb[] = [
      { x: width * 0.78, y: height * 0.22, vx: 0.18, vy: 0.11, radius: 280, hue: 'rgba(153, 69, 255, 0.18)' },
      { x: width * 0.62, y: height * 0.52, vx: -0.14, vy: 0.16, radius: 240, hue: 'rgba(20, 241, 149, 0.10)' },
      { x: width * 0.22, y: height * 0.78, vx: 0.12, vy: -0.14, radius: 220, hue: 'rgba(216, 132, 240, 0.09)' },
    ]

    const renderFrame = () => {
      if (!ctx) return
      ctx.clearRect(0, 0, width, height)
      for (const orb of orbs) {
        orb.x += orb.vx
        orb.y += orb.vy
        if (orb.x < -120 || orb.x > width + 120) orb.vx *= -1
        if (orb.y < -120 || orb.y > height + 120) orb.vy *= -1

        const grad = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, orb.radius)
        grad.addColorStop(0, orb.hue)
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

    renderFrame()
    const timer = prefersReducedMotion ? null : setInterval(renderFrame, 60)

    return () => {
      if (timer !== null) clearInterval(timer)
      window.removeEventListener('resize', handleResize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        zIndex: -3,
        opacity: 0.85,
        pointerEvents: 'none',
      }}
    />
  )
}
