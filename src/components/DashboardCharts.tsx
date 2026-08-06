"use client";

import { useEffect, useRef, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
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

// recharts' propio ResponsiveContainer se estaba quedando pegado en 422px de
// ancho sin importar el tamaño real de la tarjeta (se vio en los 4 gráficos
// a la vez, en filas de 2 y de 3 columnas por igual — no es un problema de
// timing, es su medición interna). En vez de depender de eso, medimos el
// ancho del contenedor nosotros mismos con ResizeObserver y se lo pasamos a
// cada gráfico como un número fijo en píxeles.
function useMeasuredWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setWidth(el.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { ref, width };
}

function ChartPlaceholder({ height }: { height: number }) {
  return <div style={{ height }} className="animate-pulse bg-paper rounded" />;
}

export function TierPie({ data }: { data: { key: string; label: string; value: number }[] }) {
  const { ref, width } = useMeasuredWidth();
  const filtered = data.filter((d) => d.value > 0);
  const height = 220;

  return (
    <div ref={ref}>
      {width === 0 ? (
        <ChartPlaceholder height={height} />
      ) : filtered.length === 0 ? (
        <p className="text-ink-soft text-sm">Sin datos todavía.</p>
      ) : (
        <PieChart width={width} height={height}>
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
      )}
    </div>
  );
}

export function StatusBar({ data }: { data: { key: string; label: string; value: number }[] }) {
  const { ref, width } = useMeasuredWidth();
  const height = 220;

  return (
    <div ref={ref}>
      {width === 0 ? (
        <ChartPlaceholder height={height} />
      ) : (
        <BarChart data={data} width={width} height={height} layout="vertical" margin={{ left: 8, right: 16 }}>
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
      )}
    </div>
  );
}

export function CityBar({ data }: { data: { city: string; total: number }[] }) {
  const { ref, width } = useMeasuredWidth();
  const top = data.slice(0, 10);
  const height = 280;

  return (
    <div ref={ref}>
      {width === 0 ? (
        <ChartPlaceholder height={height} />
      ) : top.length === 0 ? (
        <p className="text-ink-soft text-sm">Sin datos todavía.</p>
      ) : (
        <BarChart data={top} width={width} height={height} margin={{ bottom: 40 }}>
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
      )}
    </div>
  );
}

export function EvolutionLine({
  data,
}: {
  data: { date: string; newCompanies: number; statusChanges: number }[];
}) {
  const { ref, width } = useMeasuredWidth();
  const height = 280;

  return (
    <div ref={ref}>
      {width === 0 ? (
        <ChartPlaceholder height={height} />
      ) : data.length === 0 ? (
        <p className="text-ink-soft text-sm">Sin movimiento en este periodo.</p>
      ) : (
        <LineChart data={data} width={width} height={height} margin={{ left: 8, right: 16 }}>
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
          <Line type="monotone" dataKey="newCompanies" name="Empresas nuevas" stroke={INK} strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="statusChanges" name="Cambios de estado" stroke={DANGER} strokeWidth={2} dot={false} />
        </LineChart>
      )}
    </div>
  );
}
