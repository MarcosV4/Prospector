import Link from "next/link";

const TOOLS = [
  { key: "coffee", label: "Café", desc: "Cafeterías de especialidad — venta de bolsas de grano" },
  { key: "viales", label: "Viales", desc: "Productoras de perfume — venta de viales de muestra" },
];

export default function Home() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-50">
      <div className="w-full max-w-md">
        <h1 className="text-sm uppercase tracking-wide text-neutral-500 mb-6 text-center">
          Prospector — elige herramienta
        </h1>
        <div className="space-y-3">
          {TOOLS.map((t) => (
            <Link
              key={t.key}
              href={`/trabajar?industry=${t.key}`}
              className="block border border-neutral-300 rounded p-5 bg-white hover:border-neutral-900 transition-colors"
            >
              <div className="font-semibold">{t.label}</div>
              <div className="text-sm text-neutral-500 mt-1">{t.desc}</div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
