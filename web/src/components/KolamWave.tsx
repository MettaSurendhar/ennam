import { useEffect, useRef } from "react";

// A canvas can't resolve CSS variables, so read the theme's colours and refresh them on theme changes.
function readColours(): { dot: string; wave: string } {
  const css = getComputedStyle(document.documentElement);
  return { dot: css.getPropertyValue("--line").trim(), wave: css.getPropertyValue("--you").trim() };
}

export default function KolamWave({ level }: { level: number }): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const levelRef = useRef(level);

  useEffect(() => {
    levelRef.current = level;
  }, [level]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let colours = readColours();
    const onThemeChange = () => { colours = readColours(); };
    window.addEventListener("ennam-theme-change", onThemeChange);
    let frame = 0;
    const draw = (time: number) => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const scale = window.devicePixelRatio || 1;
      if (canvas.width !== Math.floor(width * scale) || canvas.height !== Math.floor(height * scale)) {
        canvas.width = Math.floor(width * scale);
        canvas.height = Math.floor(height * scale);
      }
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, width, height);

      const spacing = 18;
      context.fillStyle = colours.dot;
      for (let y = 9; y < height; y += spacing) {
        for (let x = 9; x < width; x += spacing) {
          const pulse = reducedMotion ? 0 : levelRef.current * Math.sin(time / 180 + x * 0.04 + y * 0.07);
          context.beginPath();
          context.arc(x, y + pulse * 5, 2.5 + (reducedMotion ? 0 : levelRef.current * 1.5), 0, Math.PI * 2);
          context.fill();
        }
      }

      if (levelRef.current > 0.02 && !reducedMotion) {
        context.strokeStyle = colours.wave;
        context.lineWidth = 2;
        context.beginPath();
        for (let x = 0; x <= width; x += 6) {
          const y = height / 2 + Math.sin(x * 0.035 + time / 120) * 12 * levelRef.current;
          if (x === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
        context.stroke();
      }

      if (!reducedMotion) frame = requestAnimationFrame(draw);
    };
    draw(performance.now());
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("ennam-theme-change", onThemeChange);
    };
  }, []);

  return (
    <div className="kolam-wrap">
      <canvas ref={canvasRef} className="kolam-canvas" aria-hidden="true" />
      <div className="level-bar" aria-label={`Audio level ${Math.round(level * 100)} percent`}>
        <i style={{ width: `${Math.round(level * 100)}%` }} />
      </div>
    </div>
  );
}
