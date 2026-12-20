'use client';

import { useEffect, useRef, useState } from 'react';

const COLORES = ['#82A198', '#C9DCD3', '#F4C95D', '#FFFFFF', '#E8A87C', '#9FD3C7'];

/** Fuegos artificiales en un canvas a pantalla completa durante unos segundos. */
const Fuegos = () => {
  const lienzo = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = lienzo.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const ajustar = () => {
      c.width = window.innerWidth * devicePixelRatio;
      c.height = window.innerHeight * devicePixelRatio;
      ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    };
    ajustar();
    window.addEventListener('resize', ajustar);
    type Chispa = { x: number; y: number; vx: number; vy: number; vida: number; color: string };
    type Cohete = { x: number; y: number; vy: number; altura: number; color: string };
    const chispas: Chispa[] = [];
    const cohetes: Cohete[] = [];
    const w = () => window.innerWidth;
    const h = () => window.innerHeight;
    const lanzar = () => cohetes.push({ x: w() * (0.15 + Math.random() * 0.7), y: h(), vy: -(11 + Math.random() * 4), altura: h() * (0.15 + Math.random() * 0.35), color: COLORES[Math.floor(Math.random() * COLORES.length)] });
    const explotar = (k: Cohete) => {
      const n = 60 + Math.floor(Math.random() * 30);
      for (let i = 0; i < n; i++) {
        const angulo = (Math.PI * 2 * i) / n;
        const fuerza = 2 + Math.random() * 3.5;
        chispas.push({ x: k.x, y: k.y, vx: Math.cos(angulo) * fuerza, vy: Math.sin(angulo) * fuerza, vida: 1, color: Math.random() < 0.7 ? k.color : '#FFFFFF' });
      }
    };
    const inicio = performance.now();
    let ultimo = 0;
    let cuadro = 0;
    const paso = (t: number) => {
      const lanzando = t - inicio < 3800;
      if (lanzando && t - ultimo > 380) {
        lanzar();
        if (Math.random() < 0.5) lanzar();
        ultimo = t;
      }
      ctx.clearRect(0, 0, w(), h());
      for (let i = cohetes.length - 1; i >= 0; i--) {
        const k = cohetes[i];
        k.y += k.vy;
        ctx.fillStyle = k.color;
        ctx.fillRect(k.x - 1.5, k.y, 3, 10);
        if (k.y <= k.altura) {
          explotar(k);
          cohetes.splice(i, 1);
        }
      }
      for (let i = chispas.length - 1; i >= 0; i--) {
        const p = chispas[i];
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 0.045;
        p.x += p.vx;
        p.y += p.vy;
        p.vida -= 0.012;
        if (p.vida <= 0) {
          chispas.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = p.vida;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (lanzando || chispas.length || cohetes.length) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => {
      cancelAnimationFrame(cuadro);
      window.removeEventListener('resize', ajustar);
    };
  }, []);
  return <canvas ref={lienzo} className="pointer-events-none fixed inset-0 z-10 h-full w-full" aria-hidden />;
};

/**
 * Celebración: fuegos artificiales y un agradecimiento de Arkava. Sin animación si el
 * celular pide reducir el movimiento. Se cierra con el botón o con Escape.
 */
export const Celebracion = ({ titulo, mensaje, onCerrar }: { titulo: string; mensaje: string; onCerrar: () => void }) => {
  const boton = useRef<HTMLButtonElement>(null);
  const [animar] = useState(() => typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    boton.current?.focus();
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar();
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [onCerrar]);
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="celebracion-titulo" className="fixed inset-0 z-50 flex items-center justify-center bg-tinta/80 p-6">
      <div className="relative w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl motion-safe:animate-[aparecer_400ms_ease-out]">
        <p className="text-5xl" aria-hidden>
          🎉
        </p>
        <h2 id="celebracion-titulo" className="mt-3 text-2xl font-bold text-tinta">
          {titulo}
        </h2>
        <p className="mt-3 text-base text-neutral-700">{mensaje}</p>
        <p className="mt-4 text-sm font-semibold text-marca">Gracias por tu compromiso. — Arkava</p>
        <button
          ref={boton}
          type="button"
          onClick={onCerrar}
          className="mt-5 w-full rounded-xl bg-marca px-4 py-3 text-base font-semibold text-white hover:bg-marca-claro focus:outline-none focus-visible:ring-4 focus-visible:ring-marca/30"
        >
          ¡Gracias!
        </button>
      </div>
      {animar ? <Fuegos /> : null}
    </div>
  );
};

/**
 * Celebra una sola vez cada meta lograda (en este celular). `ciclo` cambia con cada
 * canje, para volver a celebrar las metas cuando el saldo empieza de nuevo.
 */
export const CelebrarMetas = ({ empleadoId, ciclo, logradas, tope }: { empleadoId: string; ciclo: string; logradas: { puntos: number; valor: string }[]; tope: number }) => {
  const [meta, setMeta] = useState<{ puntos: number; valor: string } | null>(null);
  useEffect(() => {
    const clave = (p: number) => `arkava-meta:${empleadoId}:${ciclo}:${p}`;
    const nueva = [...logradas].reverse().find((m) => !localStorage.getItem(clave(m.puntos)));
    if (!nueva) return;
    // Se marca como celebrada solo cuando se muestra: si el efecto se cancela antes, se vuelve a intentar.
    const t = setTimeout(() => {
      for (const m of logradas) localStorage.setItem(clave(m.puntos), '1');
      setMeta(nueva);
    }, 400);
    return () => clearTimeout(t);
  }, [empleadoId, ciclo, logradas]);
  if (!meta) return null;
  const enTope = meta.puntos >= tope;
  return (
    <Celebracion
      titulo={enTope ? '¡Llegaste al tope!' : `¡Llegaste a ${meta.puntos.toLocaleString('es-CO')} puntos!`}
      mensaje={
        enTope
          ? `Tus puntos ya valen ${meta.valor}, lo máximo. Puedes canjearlos por dinero cuando quieras.`
          : `Tus puntos ya valen ${meta.valor}. Tu puntualidad de cada día hace grande a Arkava. ¡Sigue así!`
      }
      onCerrar={() => setMeta(null)}
    />
  );
};
