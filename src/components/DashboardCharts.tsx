"use client";

import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from "recharts";

const INK = "#1B1D3A";
const SLATE = "#54566B";
const PLATINUM = "#E8D5B5";
const LINE_COLOR = "#C9B9A3";
const DANGER = "#8C2F3D";
const MUTED_1 = "#DDD6C8";
const MUTED_2 = "#EDE7DA";

const TIER_COLORS: Record<string, string> = {
  high: INK,
  medium: SLATE,
  review: PLATINUM,
  low: LINE_COLOR,
  irrelevant: MUTED_1,
  unscored: MUTED_2,
};

const tooltipStyle = {
  fontSize: 12,
  borderRadius: 8,
  border: `1px solid ${LINE_COLOR}`,
};

// ResponsiveContainer de recharts a veces mide el ancho disponible ANTES de
// que el layout final (grid/flex) haya terminado de acomodarse, y se queda
// pegado en ese número — es lo que causaba que los 4 gráficos midieran
// siempre lo mismo (422px) sin importar si estaban en una fila de 2 o de 3
// columnas. Esperar a que el componente esté montado en el navegador (un
// tick después del layout inicial) antes de renderizar el gráfico evita esa
// medición prematura.
function useChartReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return ready;
}

function ChartPlaceholder({ height }: { height: number }) {
  return <div style={{ height }} className="animate-pulse bg-paper rounded" />;
}

export function TierPie({ data }: { data: { key: string; label: string; value: number }[] }) {
  const ready = useChartReady();
  const filtered = data.filter((d) => d.value > 0);
  if (!ready) return <ChartPlaceholder height={220} />;
  if (filtered.length === 0) return <p className="text-ink-soft text-sm">Sin datos todavía.</p>;
  return (
    <ResponsiveContainer width="100%" height={220}>
      <PieChart>
        <Pie
          data={filtered}
          dataKey="value"
          nameKey="label"
          innerRadius={48}
          outerRadius={80}
          paddingAngle={2}
        >
          {filtered.map((d) => (
            <Cell key={d.key} fill={TIER_COLORS[d.key] || SLATE} stroke="none" />
          ))}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function StatusBar({ data }: { data: { key: string; label: string; value: number }[] }) {
  const ready = useChartReady();
  if (!ready) return <ChartPlaceholder height={220} />;
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }}>
        <XAxis type="number" hide allowDecimals={false} />
        <YAxis
          type="category"
          dataKey="label"
          width={100}
          tick={{ fontSize: 11, fill: INK }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip contentStyle={tooltipStyle} />
        <Bar dataKey="value" fill={SLATE} radius={[0, 4, 4, 0]} barSize={16} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function CityBar({ data }: { data: { city: string; total: number }[] }) {
  const ready = useChartReady();
  const top = data.slice(0, 10);
  if (!ready) return <ChartPlaceholder height={280} />;
  if (top.length === 0) return <p className="text-ink-soft text-sm">Sin datos todavía.</p>;
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={top} margin={{ bottom: 40 }}>
        <CartesianGrid vertical={false} stroke={LINE_COLOR} />
        <XAxis
          dataKey="city"
          tick={{ fontSize: 10, fill: INK }}
          interval={0}
          angle={-25}
          textAnchor="end"
          axisLine={{ stroke: LINE_COLOR }}
          tickLine={false}
        />
        <YAxis tick={{ fontSize: 11, fill: INK }} allowDecimals={false} axisLine={false} tickLine={false} />
        <Tooltip contentStyle={tooltipStyle} />
        <Bar dataKey="total" fill={INK} radius={[4, 4, 0, 0]} barSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function EvolutionLine({
  data,
}: {
  data: { date: string; newCompanies: number; statusChanges: number }[];
}) {
  const ready = useChartReady();
  if (!ready) return <ChartPlaceholder height={280} />;
  if (data.length === 0) return <p className="text-ink-soft text-sm">Sin movimiento en este periodo.</p>;
  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ left: 8, right: 16 }}>
        <CartesianGrid vertical={false} stroke={LINE_COLOR} />
        <XAxis
          dataKey="date"
          tick={{ fontSize: 10, fill: INK }}
          axisLine={{ stroke: LINE_COLOR }}
          tickLine={false}
        />
        <YAxis tick={{ fontSize: 11, fill: INK }} allowDecimals={false} axisLine={false} tickLine={false} />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        <Line
          type="monotone"
          dataKey="newCompanies"
          name="Empresas nuevas"
          stroke={INK}
          strokeWidth={2}
          dot={false}
        />
        <Line
          type="monotone"
          dataKey="statusChanges"
          name="Cambios de estado"
          stroke={DANGER}
          strokeWidth={2}
          dot={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
