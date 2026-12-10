import { useMemo, useState } from "react";
import { send } from "../../api/client";
import { domainApi, downloadData } from "../../api/domain";
import { RecordForm, type Field } from "../../components/forms/RecordForm";
import { AsyncState } from "../../components/ui/AsyncState";
import { useFamilyData, useRefresh } from "../useFamilyData";
import { useUrlParam } from "../../hooks/useUrlParam";
type Entry = {
  id: string;
  description: string;
  amount: string;
  category: string;
  competence: string;
  kind: "EXPENSE" | "INCOME";
  status: string;
  dueDate?: string | null;
  paidAt?: string | null;
  notes?: string | null;
  recurrence: string | null;
};
const currency = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export function FinancePage({ familyId }: { familyId: string }) {
  const [month, setMonth] = useUrlParam("financeMonth", new Date().toISOString().slice(0, 7));
  const [statusFilter, setStatusFilter] = useUrlParam("financeStatus", "ALL");
  const [categoryFilter, setCategoryFilter] = useUrlParam("financeCategory", "ALL");
  const [kindFilter, setKindFilter] = useUrlParam("financeKind", "ALL");
  const query = useFamilyData<{ entries: Entry[]; total: number }>("finance", familyId, "&month=" + month);
  const refresh = useRefresh();
  const [editing, setEditing] = useState<Entry | "new" | "new-income" | null>(null);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const entries = query.data?.entries ?? [];
  const categories = useMemo(
    () => Array.from(new Set(entries.map((entry) => entry.category))).sort((a, b) => a.localeCompare(b, "pt-BR")),
    [entries],
  );
  const filteredEntries = entries.filter(
    (entry) =>
      (statusFilter === "ALL" || entry.status === statusFilter) &&
      (categoryFilter === "ALL" || entry.category === categoryFilter) &&
      (kindFilter === "ALL" || entry.kind === kindFilter),
  );
  const totals = entries.reduce(
    (summary, entry) => {
      const amount = Number(entry.amount);
      if (entry.status === "CANCELLED") return summary;
      if (entry.kind === "INCOME") summary.income += amount;
      else {
        summary.active += amount;
        if (entry.status === "PAID") summary.paid += amount;
        if (entry.status === "PLANNED") summary.planned += amount;
      }
      return summary;
    },
    { paid: 0, planned: 0, active: 0, income: 0 },
  );
  const statusLabel = (status: string) => (status === "PAID" ? "Paga" : status === "CANCELLED" ? "Cancelada" : "Prevista");
  const balance = totals.income - totals.active;
  const fields: Field[] = [
    { name: "description", label: "Descrição", required: true },
    { name: "amount", label: "Valor (R$)", type: "number", required: true, min: 0.01, step: "0.01" },
    { name: "category", label: "Categoria", required: true },
    {
      name: "kind",
      label: "Tipo",
      type: "select",
      required: true,
      options: [
        { value: "EXPENSE", label: "Despesa" },
        { value: "INCOME", label: "Receita" },
      ],
    },
    { name: "competence", label: "Competência", type: "month", required: true },
    { name: "dueDate", label: "Vencimento", type: "date" },
    {
      name: "status",
      label: "Situação",
      type: "select",
      required: true,
      options: [
        { value: "PLANNED", label: "Prevista" },
        { value: "PAID", label: "Paga" },
        { value: "CANCELLED", label: "Cancelada" },
      ],
    },
    {
      name: "recurrence",
      label: "Recorrência",
      type: "select",
      options: [{ value: "MONTHLY", label: "Mensal (próxima após pagamento)" }],
    },
    { name: "notes", label: "Observações", type: "textarea" },
  ];
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">ORGANIZAÇÃO FINANCEIRA</p>
          <h1>Contas da família</h1>
          <p className="subtitle">Registre valores e categorias. Não informe números de cartão ou CVV.</p>
        </div>
        <div className="actions">
          <button className="button button-secondary" onClick={() => setEditing("new-income")}>＋ Adicionar renda</button>
          <button className="button button-primary" onClick={() => setEditing("new")}>＋ Nova despesa</button>
        </div>
      </div>
      <div className="filters">
        <label>
          Competência
          <input
            type="month"
            value={month}
            onChange={(e) => {
              if (e.target.value) setMonth(e.target.value);
            }}
          />
        </label>
        <label>
          Situação
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">Todas</option>
            <option value="PLANNED">Previstas</option>
            <option value="PAID">Pagas</option>
            <option value="CANCELLED">Canceladas</option>
          </select>
        </label>
        <label>
          Categoria
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="ALL">Todas</option>
            {categories.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
        </label>
        <label>
          Tipo
          <select value={kindFilter} onChange={(e) => setKindFilter(e.target.value)}>
            <option value="ALL">Receitas e despesas</option>
            <option value="INCOME">Receitas</option>
            <option value="EXPENSE">Despesas</option>
          </select>
        </label>
        <button className="text-button" onClick={() => setExporting(!exporting)}>
          Exportar dados
        </button>
      </div>
      {editing && (
        <section className="panel editor">
          <RecordForm
            fields={fields}
            key={typeof editing === "string" ? editing : editing.id}
            initial={
              typeof editing === "string"
                ? { competence: month, kind: editing === "new-income" ? "INCOME" : "EXPENSE", status: "PLANNED" }
                : {
                    description: editing.description,
                    amount: Number(editing.amount),
                    category: editing.category,
                    kind: editing.kind,
                    competence: editing.competence.slice(0, 7),
                    status: editing.status,
                    dueDate: editing.dueDate?.slice(0, 10) ?? "",
                    notes: editing.notes ?? "",
                    recurrence: editing.recurrence,
                  }
            }
            onCancel={() => setEditing(null)}
            onSubmit={async (values) => {
              const body = { ...values, recurrence: values.recurrence || null, dueDate: values.dueDate || null, notes: values.notes || null };
              if (editing === "new" || editing === "new-income") await domainApi.create("finance", { ...body, familyId });
              else await domainApi.update("finance", editing.id, body);
              setEditing(null);
              await refresh();
            }}
          />
        </section>
      )}
      {exporting && (
        <section className="panel editor">
          <RecordForm
            fields={[
              { name: "password", label: "Confirme sua senha", type: "password", required: true },
              {
                name: "format",
                label: "Formato",
                type: "select",
                required: true,
                options: [
                  { value: "json", label: "JSON" },
                  { value: "csv", label: "CSV" },
                ],
              },
            ]}
            initial={{ format: "csv" }}
            submitLabel="Exportar"
            onCancel={() => setExporting(false)}
            onSubmit={async (values) => {
              const result = await send("/api/v1/finance/export", "POST", { ...values, familyId });
              downloadData(result, "financeiro." + values.format, values.format === "csv");
              setExporting(false);
            }}
          />
        </section>
      )}
      {error && <p className="form-error">{error}</p>}
      <AsyncState pending={query.isPending} error={query.error} retry={query.refetch}>
        <section className="finance-summary-grid" aria-label="Resumo financeiro do mês">
          <article className="summary mint"><span>Total ativo</span><strong>{currency(totals.active)}</strong><small>Previsto e pago</small></article>
          <article className="summary finance-summary-paid"><span>Pago</span><strong>{currency(totals.paid)}</strong><small>Contas quitadas</small></article>
          <article className="summary finance-summary-open"><span>Em aberto</span><strong>{currency(totals.planned)}</strong><small>Contas previstas</small></article>
          <article className="summary finance-summary-income"><span>Receitas</span><strong>{currency(totals.income)}</strong><small>Entradas previstas e recebidas</small></article>
          <article className={`summary ${balance >= 0 ? "mint" : "finance-summary-open"}`}><span>Saldo projetado</span><strong>{currency(balance)}</strong><small>Receitas menos despesas ativas</small></article>
        </section>
        <div className="record-list">
          {filteredEntries.map((entry) => (
            <article className="record-row" key={entry.id}>
              <div>
                <h3>{entry.description}</h3>
                <p>
                  {entry.kind === "INCOME" ? "Receita" : "Despesa"} · {entry.category} · {statusLabel(entry.status)}
                </p>
                <small>
                  {entry.dueDate ? `Vencimento: ${new Date(entry.dueDate).toLocaleDateString("pt-BR")}` : "Sem vencimento"}
                  {entry.recurrence === "MONTHLY" ? " · Repete mensalmente" : ""}
                </small>
                <b>{currency(Number(entry.amount))}</b>
              </div>
              <div className="actions">
                <button className="text-button" onClick={() => setEditing(entry)}>
                  Editar / pagar
                </button>
                <button
                  className="danger-button"
                  onClick={async () => {
                    if (!confirm("Excluir esta conta?")) return;
                    try {
                      await domainApi.remove("finance", entry.id);
                      await refresh();
                    } catch (error) {
                      setError((error as Error).message);
                    }
                  }}
                >
                  Excluir
                </button>
              </div>
            </article>
          ))}
          {!filteredEntries.length && (
            <div className="empty-state">
              <h2>{entries.length ? "Nenhuma conta corresponde aos filtros" : "Nenhuma conta neste mês"}</h2>
              <p>{entries.length ? "Ajuste os filtros para ver outras contas." : "Registre a primeira despesa para acompanhar o total previsto."}</p>
            </div>
          )}
        </div>
      </AsyncState>
    </>
  );
}
