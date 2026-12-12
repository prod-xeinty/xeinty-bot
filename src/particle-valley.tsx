import { useEffect, useRef } from 'react'

export function ParticleValley() {
  const backdrop = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = backdrop.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const light = document.documentElement.dataset.theme === 'light'
    const pointer = { x: 0, y: 0 }
    let offsetX = 0
    let offsetY = 0
    let frame = 0
    let last = 0
    let elapsed = 0
    let width = 0
    let height = 0
    let columns = 0
    let rows = 0

    function draw() {
      if (!context) return
      const scale = Math.max(width * .69, height * .67)
      context.clearRect(0, 0, width, height)
      context.fillStyle = light ? '#484848' : '#ededed'
      offsetX += (pointer.x - offsetX) * .075
      offsetY += (pointer.y - offsetY) * .075
      const drift = elapsed * 3.7
      for (let row = 0; row < rows; row++) {
        const depth = 12 + ((row * 160 / rows + (160 - drift % 160)) % 160)
        const perspective = scale / depth
        for (let col = 0; col < columns; col++) {
          const side = (col / (columns - 1)) * 2 - 1
          const x = side * 64
          const bank = Math.pow(Math.abs(side), 1.82) * 17
          const crest = Math.sin(x * .16 + elapsed * .85) * Math.cos(depth * .12)
          const ripple = Math.sin(x * .34 - elapsed * 1.3 - depth * .08)
          const peak = Math.abs(Math.sin(x * .24 + elapsed * .45)) ** 3 * 1.35
          const elevation = bank + crest * 2.5 + ripple * .78 + peak
          const sx = width * .5 + (x + offsetX * (1 + depth / 52)) * perspective
          const sy = height * .33 + (10.5 - elevation + offsetY) * perspective
          if (sx < 0 || sx > width || sy < 0 || sy > height) continue
          const size = Math.max(.95, Math.min(2.7, perspective * .065))
          context.globalAlpha = (.17 + (1 - Math.min(1, depth / 175)) * .44) * (light ? .65 : 1)
          context.beginPath()
          context.arc(sx, sy, size * .5, 0, Math.PI * 2)
          context.fill()
        }
      }
      context.globalAlpha = 1
    }

    function animate(now: number) {
      if (document.hidden || motion.matches) return
      if (!last || now - last >= 31) {
        elapsed += last ? Math.min((now - last) / 1000, .065) : 0
        last = now
        draw()
      }
      frame = requestAnimationFrame(animate)
    }

    function resize() {
      if (!canvas || !context) return
      const bounds = canvas.getBoundingClientRect()
      width = bounds.width
      height = bounds.height
      if (!width || !height) return
      const ratio = Math.min(1.5, window.devicePixelRatio || 1)
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      columns = width < 600 ? 80 : 140
      rows = width < 600 ? 64 : 96
      draw()
    }

    function refresh() {
      cancelAnimationFrame(frame)
      last = 0
      if (!document.hidden && !motion.matches) frame = requestAnimationFrame(animate)
      else draw()
    }

    function steer(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || motion.matches) return
      pointer.x = event.clientX / Math.max(width, 1) * 2 - 1
      pointer.y = event.clientY / Math.max(height, 1) * 2 - 1
    }

    resize()
    refresh()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    window.addEventListener('pointermove', steer, { passive: true })
    document.addEventListener('visibilitychange', refresh)
    motion.addEventListener('change', refresh)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('pointermove', steer)
      document.removeEventListener('visibilitychange', refresh)
      motion.removeEventListener('change', refresh)
    }
  }, [])

  return <canvas className="particle-valley" ref={backdrop} aria-hidden="true" />
}
