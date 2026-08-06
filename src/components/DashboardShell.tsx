"use client";

import { useEffect, useState } from "react";

/**
 * El Dashboard, al cargar en fresco, se queda con un layout angosto que solo
 * se corrige con un cambio real de tamaño de ventana (se vio literalmente al
 * cerrar DevTools: la página se arregla sola). Eso es la firma de un layout
 * que no termina de asentarse en la primera pintura.
 *
 * Este componente retiene todo el contenido oculto durante un instante y,
 * antes de mostrarlo, fuerza una lectura de layout (offsetHeight) — que
 * obliga al navegador a recalcular todo de forma síncrona — y dispara un
 * evento de resize real. Es la misma clase de evento que "cerrar DevTools"
 * dispara de forma natural, solo que ahora se hace solo, sin que el usuario
 * tenga que abrir y cerrar nada.
 */
export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Fuerza una lectura de layout síncrona (reflow real, no solo repintado).
    void document.body.offsetHeight;
    // Dispara un resize real, no solo un evento sintético vacío — esto es lo
    // que efectivamente vimos que arregla el problema al cerrar DevTools.
    window.dispatchEvent(new Event("resize"));

    const id = requestAnimationFrame(() => {
      void document.body.offsetHeight;
      window.dispatchEvent(new Event("resize"));
      setReady(true);
    });
    return () => cancelAnimationFrame(id);
  }, []);

  if (!ready) {
    return <div className="min-h-screen" aria-hidden="true" />;
  }
  return <>{children}</>;
}
