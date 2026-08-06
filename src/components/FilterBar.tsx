// Formulario GET normal: cada filtro queda en la URL, es compartible y no
// necesita JavaScript en el cliente para funcionar.
export default function FilterBar({
  industry,
  state,
  tier,
  values,
}: {
  industry: string;
  state?: string;
  tier?: string;
  values: {
    search?: string;
    minScore?: string;
    onlyPhone?: string;
    verdict?: string;
    dateFrom?: string;
    dateTo?: string;
    hasEmail?: string;
  };
}) {
  const hasAnyFilter =
    values.search ||
    values.minScore ||
    values.onlyPhone ||
    values.verdict ||
    values.dateFrom ||
    values.dateTo ||
    values.hasEmail;

  return (
    <form
      method="GET"
      className="flex flex-wrap items-end gap-3 mb-5 p-3 bg-white border border-line rounded"
    >
      <input type="hidden" name="industry" value={industry} />
      {state && <input type="hidden" name="state" value={state} />}
      {tier && <input type="hidden" name="tier" value={tier} />}

      <div>
        <label className="block text-[10px] uppercase tracking-wide text-ink-soft mb-1">
          Buscar
        </label>
        <input
          type="text"
          name="search"
          defaultValue={values.search || ""}
          placeholder="nombre o ciudad"
          className="border border-line rounded px-2 py-1.5 text-sm w-40"
        />
      </div>

      <div>
        <label className="block text-[10px] uppercase tracking-wide text-ink-soft mb-1">
          Score mínimo
        </label>
        <input
          type="number"
          name="minScore"
          defaultValue={values.minScore || ""}
          placeholder="0"
          className="border border-line rounded px-2 py-1.5 text-sm w-24"
        />
      </div>

      <div>
        <label className="block text-[10px] uppercase tracking-wide text-ink-soft mb-1">
          Veredicto
        </label>
        <select
          name="verdict"
          defaultValue={values.verdict || ""}
          className="border border-line rounded px-2 py-1.5 text-sm"
        >
          <option value="">Todas</option>
          <option value="si">Sí</option>
          <option value="quizas">Dudosa</option>
          <option value="no">No</option>
          <option value="sin">Sin decidir</option>
        </select>
      </div>

      <div>
        <label className="block text-[10px] uppercase tracking-wide text-ink-soft mb-1">
          Alta desde
        </label>
        <input
          type="date"
          name="dateFrom"
          defaultValue={values.dateFrom || ""}
          className="border border-line rounded px-2 py-1.5 text-sm"
        />
      </div>

      <div>
        <label className="block text-[10px] uppercase tracking-wide text-ink-soft mb-1">
          Alta hasta
        </label>
        <input
          type="date"
          name="dateTo"
          defaultValue={values.dateTo || ""}
          className="border border-line rounded px-2 py-1.5 text-sm"
        />
      </div>

      <div>
        <label className="block text-[10px] uppercase tracking-wide text-ink-soft mb-1">
          Email
        </label>
        <select
          name="hasEmail"
          defaultValue={values.hasEmail || ""}
          className="border border-line rounded px-2 py-1.5 text-sm"
        >
          <option value="">Todas</option>
          <option value="1">Con email</option>
          <option value="0">Sin email</option>
        </select>
      </div>

      <label className="flex items-center gap-1.5 text-sm pb-1.5">
        <input
          type="checkbox"
          name="onlyPhone"
          value="1"
          defaultChecked={values.onlyPhone === "1"}
        />
        Solo con teléfono
      </label>

      <button
        type="submit"
        className="text-xs uppercase tracking-wide bg-ink text-white rounded px-3 py-1.5 hover:opacity-90 transition-opacity"
      >
        Filtrar
      </button>
      {hasAnyFilter && (
        <a
          href={`?industry=${industry}${state ? `&state=${state}` : ""}${tier ? `&tier=${tier}` : ""}`}
          className="text-xs text-ink-soft underline self-center"
        >
          Limpiar filtros
        </a>
      )}
    </form>
  );
}
