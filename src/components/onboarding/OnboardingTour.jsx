import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useOnboardingStore } from '@/stores/useOnboardingStore';
import { ONBOARDING_GUIDES } from '@/data/onboardingGuides';
import { computeCardPosition, findVisibleTarget, resolveSteps } from '@/lib/onboarding';

const PAD = 6; // margen del resaltado alrededor del elemento

/** Rectángulo del elemento recortado a la parte visible de la ventana. */
function medir(el) {
  const r = el.getBoundingClientRect();
  const top = Math.max(r.top, 0);
  const left = Math.max(r.left, 0);
  const bottom = Math.min(r.bottom, window.innerHeight);
  const right = Math.min(r.right, window.innerWidth);
  return { top, left, width: Math.max(right - left, 0), height: Math.max(bottom - top, 0) };
}

/**
 * Recorrido paso a paso: oscurece la pantalla, resalta un elemento y muestra una
 * tarjeta corta. Solo muestra los pasos cuyo elemento se ve en ese momento, así que
 * en el celular se omiten solos los de menús que están cerrados.
 */
export function OnboardingTour() {
  const { activeGuideId, stepIndex, goToStep, stopGuide } = useOnboardingStore();
  const [steps, setSteps] = useState([]);
  const [medida, setMedida] = useState(null); // { index, rect, viewport }
  const reduceMotion = useReducedMotion();
  const nextBtnRef = useRef(null);

  // Al iniciar una guía, se deciden los pasos que se pueden mostrar ahora.
  useEffect(() => {
    if (!activeGuideId) {
      setSteps([]);
      setMedida(null);
      return;
    }
    const visibles = resolveSteps(ONBOARDING_GUIDES[activeGuideId]);
    if (visibles.length === 0) stopGuide();
    else setSteps(visibles);
  }, [activeGuideId, stopGuide]);

  const step = steps[stepIndex];
  const total = steps.length;
  const isLast = stepIndex >= total - 1;
  const next = () => (isLast ? stopGuide() : goToStep(stepIndex + 1));
  const prev = () => goToStep(stepIndex - 1);

  // Mide el elemento del paso actual y lo mantiene al día si la ventana cambia.
  useEffect(() => {
    if (!step) return undefined;
    const viewport = () => ({ width: window.innerWidth, height: window.innerHeight });
    if (!step.target) {
      setMedida({ index: stepIndex, rect: null, viewport: viewport() });
      return undefined;
    }
    const el = findVisibleTarget(step.target);
    if (!el) {
      // El elemento desapareció (cambió la pantalla): se omite este paso.
      if (stepIndex >= total - 1) stopGuide();
      else goToStep(stepIndex + 1);
      return undefined;
    }
    el.scrollIntoView({ block: 'center', inline: 'nearest' });
    let raf = 0;
    const actualizar = () => {
      const actual = findVisibleTarget(step.target);
      if (actual) setMedida({ index: stepIndex, rect: medir(actual), viewport: viewport() });
    };
    actualizar();
    const asentar = setTimeout(actualizar, 150); // tras el desplazamiento
    const alCambiar = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(actualizar);
    };
    window.addEventListener('resize', alCambiar);
    window.addEventListener('scroll', alCambiar, true);
    return () => {
      clearTimeout(asentar);
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', alCambiar);
      window.removeEventListener('scroll', alCambiar, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, stepIndex, total]);

  // Teclado: Esc cierra; flechas navegan.
  useEffect(() => {
    if (!activeGuideId) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') stopGuide();
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft' && stepIndex > 0) prev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeGuideId, stepIndex, total]);

  // El foco pasa al botón principal para que se pueda seguir con el teclado.
  useEffect(() => {
    if (medida && medida.index === stepIndex) nextBtnRef.current?.focus({ preventScroll: true });
  }, [medida, stepIndex]);

  if (!activeGuideId || !step || !medida || medida.index !== stepIndex) return null;

  const { rect, viewport } = medida;
  const pos = computeCardPosition(rect, viewport, step.position);
  const hole = rect && { x: rect.left - PAD, y: rect.top - PAD, w: rect.width + PAD * 2, h: rect.height + PAD * 2 };

  let cardStyle;
  let cardClass = 'pointer-events-auto';
  if (pos.mode === 'float') cardStyle = { position: 'fixed', top: pos.top, left: pos.left, width: pos.width };
  else if (pos.mode === 'dock') {
    cardClass += ` fixed left-3 right-3 mx-auto max-w-[420px] ${pos.edge === 'top' ? 'top-3' : 'bottom-4'}`;
  } else cardClass += ' fixed inset-x-3 top-1/2 mx-auto max-w-[380px] -translate-y-1/2';

  const t = reduceMotion ? { duration: 0 } : { duration: 0.18 };

  return (
    <div className="fixed inset-0 z-[70]" data-testid="onboarding-tour">
      {/* Fondo oscuro con un hueco sobre el elemento resaltado; bloquea los toques */}
      <svg className="absolute inset-0 h-full w-full" aria-hidden="true" onClick={(e) => e.stopPropagation()}>
        <defs>
          <mask id="onb-mask">
            <rect width="100%" height="100%" fill="white" />
            {hole && <rect x={hole.x} y={hole.y} width={hole.w} height={hole.h} rx="12" fill="black" />}
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="rgba(2,6,23,0.72)" mask="url(#onb-mask)" />
      </svg>
      {hole && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-xl border-2 border-white/90 shadow-[0_0_0_4px_rgba(255,255,255,0.15)]"
          style={{ top: hole.y, left: hole.x, width: hole.w, height: hole.h }}
        />
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={stepIndex}
          role="dialog"
          aria-label={step.title}
          aria-live="polite"
          className={cardClass}
          style={cardStyle}
          initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={t}
        >
          <div className="rounded-2xl border bg-white p-4 text-slate-900 shadow-2xl dark:bg-slate-900 dark:text-slate-50">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-base font-bold leading-snug">{step.title}</h2>
              <button type="button" onClick={stopGuide} aria-label="Cerrar recorrido" className="-mr-1 -mt-1 rounded-md p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{step.content}</p>

            <div className="mt-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5" role="img" aria-label={`Paso ${stepIndex + 1} de ${total}`}>
                {steps.map((_, i) => (
                  <span key={i} className={`h-1.5 rounded-full transition-all ${i === stepIndex ? 'w-5 bg-primary' : 'w-1.5 bg-slate-300 dark:bg-slate-600'}`} />
                ))}
              </div>
              <div className="flex items-center gap-2">
                {stepIndex === 0 && !isLast && (
                  <Button type="button" variant="ghost" size="sm" onClick={stopGuide}>Saltar</Button>
                )}
                {stepIndex > 0 && (
                  <Button type="button" variant="outline" size="sm" onClick={prev}>
                    <ChevronLeft className="mr-1 h-4 w-4" /> Atrás
                  </Button>
                )}
                <Button ref={nextBtnRef} type="button" size="sm" onClick={next}>
                  {isLast ? '¡Listo!' : 'Siguiente'}
                  {!isLast && <ChevronRight className="ml-1 h-4 w-4" />}
                </Button>
              </div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
