import { useMemo, useState } from "react";
import { send } from "../../api/client";
import { domainApi, downloadData } from "../../api/domain";
import { RecordForm, type Field } from "../../components/forms/RecordForm";
import { AsyncState } from "../../components/ui/AsyncState";
import { useFamilyData, useRefresh } from "../useFamilyData";
import { useUrlParam } from "../../hooks/useUrlParam";
import { useConfirm } from "../../components/ui/ConfirmProvider";
import { useToast } from "../../components/ui/ToastProvider";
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
  documentId?: string | null;
  recurrence: string | null;
};
type Budget = { id: string; category: string; month: string; amount: string; spent: number };
type AnnualSummary = { month: string; income: number; expense: number; balance: number; count: number };
type FinanceHistory = { id: string; action: string; createdAt: string; actor: { name: string } | null };
type FinanceMatrix = { months: string[]; rows: { kind: "INCOME" | "EXPENSE"; category: string; values: number[] }[] };
const currency = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export function FinancePage({ familyId }: { familyId: string }) {
  const [month, setMonth] = useUrlParam("financeMonth", new Date().toISOString().slice(0, 7));
  const [statusFilter, setStatusFilter] = useUrlParam("financeStatus", "ALL");
  const [categoryFilter, setCategoryFilter] = useUrlParam("financeCategory", "ALL");
  const [kindFilter, setKindFilter] = useUrlParam("financeKind", "ALL");
  const [search, setSearch] = useUrlParam("financeSearch", "");
  const [year] = useUrlParam("financeYear", month.slice(0, 4));
  const query = useFamilyData<{ entries: Entry[]; total: number }>("finance", familyId, "&month=" + month);
  const budgetsQuery = useFamilyData<Budget[]>("finance/budgets", familyId, "&month=" + month);
  const annualQuery = useFamilyData<AnnualSummary[]>("finance/summary", familyId, "&year=" + year);
  const historyQuery = useFamilyData<FinanceHistory[]>("finance/history", familyId);
  const matrixQuery = useFamilyData<FinanceMatrix>("finance/matrix", familyId, "&year=" + year);
  const refresh = useRefresh();
  const [editing, setEditing] = useState<Entry | "new" | "new-income" | null>(null);
  const [exporting, setExporting] = useState(false);
  const [budgeting, setBudgeting] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const confirm = useConfirm();
  const toast = useToast();
  const saveCell = async (id: string, data: Record<string, unknown>) => {
    try { await domainApi.update("finance", id, data); toast.success("Alteração salva", "A célula foi atualizada."); await refresh(); }
    catch (saveError) { setError((saveError as Error).message); }
  };
  const entries = query.data?.entries ?? [];
  const categories = useMemo(
    () => Array.from(new Set(entries.map((entry) => entry.category))).sort((a, b) => a.localeCompare(b, "pt-BR")),
    [entries],
  );
  const filteredEntries = entries.filter(
    (entry) =>
      (statusFilter === "ALL" || entry.status === statusFilter) &&
      (categoryFilter === "ALL" || entry.category === categoryFilter) &&
      (kindFilter === "ALL" || entry.kind === kindFilter) &&
      (!search.trim() || `${entry.description} ${entry.category} ${entry.notes ?? ""}`.toLocaleLowerCase("pt-BR").includes(search.trim().toLocaleLowerCase("pt-BR"))),
  ).sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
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
  const balance = totals.income - totals.active;
  const annualTotals = (annualQuery.data ?? []).reduce((summary, item) => ({ income: summary.income + item.income, expense: summary.expense + item.expense, balance: summary.balance + item.balance }), { income: 0, expense: 0, balance: 0 });
  const annualRows = useMemo(() => {
    const currentMonth = new Date().getMonth() + 1;
    return [...(annualQuery.data ?? [])].sort((a, b) => {
      const order = (monthValue: string) => { const monthNumber = Number(monthValue.slice(5, 7)); return monthNumber >= currentMonth ? monthNumber - currentMonth : monthNumber + 12 - currentMonth; };
      return order(a.month) - order(b.month);
    });
  }, [annualQuery.data]);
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
    <div className="finance-page">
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
        <label className="finance-search-field">
          Buscar
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Descrição ou categoria" />
        </label>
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
        <label className="text-button">
          Importar CSV
          <input type="file" accept=".csv,text/csv" hidden onChange={async (event) => { const file = event.target.files?.[0]; if (!file) return; setImporting(true); try { await send("/api/v1/finance/import", "POST", { familyId, csv: await file.text() }); await refresh(); } finally { setImporting(false); event.target.value = ""; } }} />
        </label>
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
              { name: "month", label: "Competência (opcional)", type: "month" },
              { name: "category", label: "Categoria (opcional)" },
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
              { name: "kind", label: "Tipo (opcional)", type: "select", options: [{ value: "EXPENSE", label: "Despesas" }, { value: "INCOME", label: "Receitas" }] },
            ]}
            initial={{ format: "csv" }}
            submitLabel="Exportar"
            onCancel={() => setExporting(false)}
            onSubmit={async (values) => {
              const result = await send("/api/v1/finance/export", "POST", { ...values, familyId, month: values.month || undefined, category: values.category || undefined, kind: values.kind || undefined });
              downloadData(result, "financeiro." + values.format, values.format === "csv");
              setExporting(false);
            }}
          />
        </section>
      )}
      {budgeting && (
        <section className="panel editor">
          <h2>Definir orçamento do mês</h2>
          <p className="subtitle">Crie ou atualize o limite de uma categoria para {month}.</p>
          <RecordForm
            fields={[
              { name: "category", label: "Categoria", required: true },
              { name: "amount", label: "Limite (R$)", type: "number", required: true, min: 0.01, step: "0.01" },
            ]}
            initial={editingBudget ? { category: editingBudget.category, amount: Number(editingBudget.amount) } : { amount: 0 }}
            submitLabel="Salvar orçamento"
            onCancel={() => setBudgeting(false)}
            onSubmit={async (values) => {
              await domainApi.create("finance/budgets", { ...values, amount: Number(values.amount), month, familyId });
              setBudgeting(false);
              setEditingBudget(null);
              await refresh();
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
        <section className="panel finance-budget-panel" aria-labelledby="finance-budget-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">PLANEJAMENTO</p>
              <h2 id="finance-budget-title">Orçamento por categoria</h2>
            </div>
            <button className="button button-secondary" onClick={() => { setEditingBudget(null); setBudgeting(true); }}>＋ Definir limite</button>
          </div>
          {budgetsQuery.isPending && <p className="muted">Carregando orçamentos…</p>}
          {!budgetsQuery.isPending && !budgetsQuery.data?.length && <p className="muted">Nenhum limite definido para este mês.</p>}
          <div className="finance-budget-list">
            {(budgetsQuery.data ?? []).map((budget) => {
              const remaining = Number(budget.amount) - Number(budget.spent);
              const percentage = Math.min(100, Math.round((Number(budget.spent) / Number(budget.amount)) * 100));
              return (
                <article className="finance-budget-row" key={budget.id}>
                  <div className="finance-budget-copy"><strong>{budget.category}</strong><span>{currency(Number(budget.spent))} de {currency(Number(budget.amount))}</span></div>
                  <div className="finance-budget-track" aria-label={`${percentage}% do orçamento utilizado`}><span style={{ width: `${percentage}%` }} /></div>
                  <small className={remaining < 0 ? "form-error" : "muted"}>{remaining >= 0 ? `${currency(remaining)} disponíveis` : `${currency(Math.abs(remaining))} acima do limite`}</small>
                  <div className="actions"><button className="text-button" onClick={() => { setEditingBudget(budget); setBudgeting(true); }}>Editar</button><button className="danger-button" onClick={async () => { if (await confirm({ title: "Excluir orçamento?", description: "O limite desta categoria será removido.", confirmLabel: "Excluir orçamento" })) { await domainApi.remove("finance/budgets", budget.id); toast.success("Orçamento excluído", "O limite foi removido."); await refresh(); } }}>Excluir</button></div>
                </article>
              );
            })}
          </div>
        </section>
        <section className="panel finance-annual-panel" aria-labelledby="finance-annual-title">
          <div className="section-heading">
            <div><p className="eyebrow">ACOMPANHAMENTO</p><h2 id="finance-annual-title">Visão de {year}</h2></div>
            <div className="finance-annual-totals"><span>Receitas <strong>{currency(annualTotals.income)}</strong></span><span>Despesas <strong>{currency(annualTotals.expense)}</strong></span><span>Saldo <strong>{currency(annualTotals.balance)}</strong></span></div>
          </div>
          <div className="finance-annual-list">
            {annualRows.map((item) => <div className="finance-annual-row" key={item.month}><strong>{new Date(`${item.month}-01T00:00:00Z`).toLocaleDateString("pt-BR", { month: "long" })}</strong><span>{currency(item.income)}</span><span>{currency(item.expense)}</span><b className={item.balance < 0 ? "form-error" : ""}>{currency(item.balance)}</b></div>)}
          </div>
          <div className="finance-annual-bars" aria-label="Gráfico anual de receitas e despesas">
            {annualRows.map((item) => { const max = Math.max(item.income, item.expense, 1); return <div className="finance-annual-bar" key={`bar-${item.month}`}><span>{new Date(`${item.month}-01T00:00:00Z`).toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}</span><div className="finance-annual-bar-track"><i className="finance-annual-bar-income" style={{ width: `${(item.income / max) * 100}%` }} /><i className="finance-annual-bar-expense" style={{ width: `${(item.expense / max) * 100}%` }} /></div><b>{currency(item.balance)}</b></div>; })}
          </div>
        </section>
        <section className="panel finance-spreadsheet" aria-labelledby="finance-spreadsheet-title">
          <div className="finance-sheet-heading"><div><p className="eyebrow">PLANILHA DO MÊS</p><h2 id="finance-spreadsheet-title">Lançamentos financeiros</h2></div><span className="finance-sheet-hint">Edite as células e use Tab para navegar</span></div>
          <div className="finance-spreadsheet-scroll"><table><thead><tr><th scope="col">Situação</th><th scope="col">Descrição</th><th scope="col">Categoria</th><th scope="col">Vencimento</th><th scope="col">Tipo</th><th scope="col">Valor</th><th scope="col">Ações</th></tr></thead><tbody>
            {filteredEntries.map((entry) => <tr className={`finance-spreadsheet-row finance-status-${entry.status.toLowerCase()}`} key={`sheet-${entry.id}`}>
              <td><select aria-label={`Situação de ${entry.description}`} defaultValue={entry.status} onChange={(event) => void saveCell(entry.id, { status: event.target.value, ...(event.target.value === "PAID" ? { paidAt: new Date().toISOString() } : {}) })}><option value="PLANNED">Prevista</option><option value="PAID">Paga</option><option value="CANCELLED">Cancelada</option></select></td>
              <td><input aria-label="Descrição" defaultValue={entry.description} onBlur={(event) => { if (event.target.value.trim() && event.target.value !== entry.description) void saveCell(entry.id, { description: event.target.value.trim() }); }} /></td>
              <td><input aria-label="Categoria" defaultValue={entry.category} onBlur={(event) => { if (event.target.value.trim() && event.target.value !== entry.category) void saveCell(entry.id, { category: event.target.value.trim() }); }} /></td>
              <td><input aria-label="Vencimento" type="date" defaultValue={entry.dueDate?.slice(0, 10) ?? ""} onBlur={(event) => void saveCell(entry.id, { dueDate: event.target.value || null })} /></td>
              <td><select aria-label="Tipo" defaultValue={entry.kind} onChange={(event) => void saveCell(entry.id, { kind: event.target.value })}><option value="EXPENSE">Despesa</option><option value="INCOME">Receita</option></select></td>
              <td><input className="finance-sheet-number" aria-label="Valor" type="number" min="0.01" step="0.01" defaultValue={Number(entry.amount).toFixed(2)} onBlur={(event) => { const value = Number(event.target.value); if (value > 0 && value !== Number(entry.amount)) void saveCell(entry.id, { amount: value }); }} /></td>
              <td><button className="text-button" onClick={() => setEditing(entry)}>Detalhes</button><button className="danger-button" onClick={async () => { if (await confirm({ title: "Excluir lançamento?", description: "Esta linha será removida definitivamente.", confirmLabel: "Excluir lançamento" })) { await domainApi.remove("finance", entry.id); toast.success("Lançamento excluído", "A linha foi removida."); await refresh(); } }}>Excluir</button></td>
            </tr>)}
            {!filteredEntries.length && <tr><td colSpan={7}><div className="empty-state"><h2>{entries.length ? "Nenhum lançamento corresponde aos filtros" : "Nenhum lançamento neste mês"}</h2><p>{entries.length ? "Ajuste os filtros para continuar." : "Adicione a primeira receita ou despesa."}</p></div></td></tr>}
          </tbody><tfoot><tr><td colSpan={5}>{filteredEntries.length} lançamento{filteredEntries.length === 1 ? "" : "s"}</td><td className="finance-sheet-number">{currency(balance)}</td><td>Saldo do mês</td></tr></tfoot></table></div>
        </section>
        <section className="finance-matrix" aria-labelledby="finance-matrix-title">
          <div className="finance-matrix-heading"><div><p className="eyebrow">PLANEJAMENTO ANUAL</p><h2 id="finance-matrix-title">Planilha financeira</h2></div><span>{year} · valores por categoria e mês</span></div>
          <div className="finance-matrix-scroll"><table><thead><tr><th>Categoria</th>{(matrixQuery.data?.months ?? []).map((item) => <th key={item}>{new Date(`${item}-01T00:00:00Z`).toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}</th>)}<th>Total</th></tr></thead><tbody>
            {(matrixQuery.data?.rows ?? []).map((row) => <tr className={row.kind === "INCOME" ? "finance-matrix-income" : "finance-matrix-expense"} key={`${row.kind}-${row.category}`}><th><span>{row.kind === "INCOME" ? "Entrada" : "Saída"}</span>{row.category}</th>{row.values.map((value, index) => <td key={`${row.category}-${index}`}>{value ? currency(value) : "—"}</td>)}<td className="finance-matrix-total">{currency(row.values.reduce((sum, value) => sum + value, 0))}</td></tr>)}
            {!matrixQuery.isPending && !matrixQuery.data?.rows.length && <tr><td colSpan={14}>Nenhum lançamento no ano selecionado.</td></tr>}
          </tbody></table></div>
        </section>
        <section className="panel finance-sheet" aria-labelledby="finance-sheet-title">
          <div className="finance-sheet-heading"><div><p className="eyebrow">LANÇAMENTOS DO MÊS</p><h2 id="finance-sheet-title">Controle financeiro</h2></div><span className="finance-sheet-hint">Use Editar para alterar uma linha</span></div>
          <div className="record-list finance-table" role="table" aria-label="Lançamentos financeiros">
          <div className="finance-table-header" role="row"><span>Status</span><span>Descrição</span><span>Categoria</span><span>Vencimento</span><span>Tipo</span><span>Valor</span><span>Ações</span></div>
          {filteredEntries.map((entry) => (
            <article className={`record-row finance-table-row finance-status-${entry.status.toLowerCase()}`} key={entry.id} role="row">
              <select className="finance-cell finance-status-cell" aria-label={`Situação de ${entry.description}`} defaultValue={entry.status} onChange={(event) => void saveCell(entry.id, { status: event.target.value, ...(event.target.value === "PAID" ? { paidAt: new Date().toISOString() } : {}) })}><option value="PLANNED">Prevista</option><option value="PAID">Paga</option><option value="CANCELLED">Cancelada</option></select>
              <div>
                <input className="finance-cell finance-description-cell" aria-label="Descrição" defaultValue={entry.description} onBlur={(event) => { if (event.target.value.trim() && event.target.value !== entry.description) void saveCell(entry.id, { description: event.target.value.trim() }); }} />
              </div>
              <input className="finance-cell" aria-label="Categoria" defaultValue={entry.category} onBlur={(event) => { if (event.target.value.trim() && event.target.value !== entry.category) void saveCell(entry.id, { category: event.target.value.trim() }); }} />
              <input className="finance-cell" aria-label="Vencimento" type="date" defaultValue={entry.dueDate?.slice(0, 10) ?? ""} onBlur={(event) => void saveCell(entry.id, { dueDate: event.target.value || null })} />
              <select className="finance-cell" aria-label="Tipo" defaultValue={entry.kind} onChange={(event) => void saveCell(entry.id, { kind: event.target.value })}><option value="EXPENSE">Despesa</option><option value="INCOME">Receita</option></select>
              <input className="finance-cell finance-amount-cell" aria-label="Valor" type="number" min="0.01" step="0.01" defaultValue={Number(entry.amount).toFixed(2)} onBlur={(event) => { const value = Number(event.target.value); if (value > 0 && value !== Number(entry.amount)) void saveCell(entry.id, { amount: value }); }} />
              <div className="actions">
                <label className="text-button">Anexar comprovante<input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" hidden onChange={async (event) => { const file = event.target.files?.[0]; if (!file) return; const reader = new FileReader(); reader.onload = async () => { const base64 = String(reader.result).split(",")[1] ?? ""; await send(`/api/v1/finance/${entry.id}/receipt`, "POST", { filename: file.name, mime: file.type, base64 }); await refresh(); }; reader.readAsDataURL(file); event.target.value = ""; }} /></label>
                {entry.documentId && <button className="text-button" onClick={async () => { const result = await send<{ url: string }>(`/api/v1/finance/${entry.id}/receipt`, "GET"); window.open(result.url, "_blank", "noopener,noreferrer"); }}>Abrir comprovante</button>}
                {entry.documentId && <button className="danger-button" onClick={async () => { if (await confirm({ title: "Remover comprovante?", description: "O arquivo continuará protegido, mas será removido deste lançamento.", confirmLabel: "Remover comprovante" })) { await send(`/api/v1/finance/${entry.id}/receipt`, "DELETE"); toast.success("Comprovante removido", "O lançamento foi atualizado."); await refresh(); } }}>Remover comprovante</button>}
                <button className="text-button" onClick={async () => { await send(`/api/v1/finance/${entry.id}/duplicate`, "POST", {}); await refresh(); }}>Duplicar</button>
                {entry.status !== "PAID" && entry.status !== "CANCELLED" && <button className="text-button" onClick={async () => { await domainApi.update("finance", entry.id, { status: "PAID", paidAt: new Date().toISOString() }); await refresh(); }}>Marcar como paga</button>}
                <button className="text-button" onClick={() => setEditing(entry)}>
                  Editar / pagar
                </button>
                <button
                  className="danger-button"
                  onClick={async () => {
                    if (!(await confirm({ title: "Excluir lançamento?", description: "Esta movimentação será removida definitivamente.", confirmLabel: "Excluir lançamento" }))) return;
                    try {
                      await domainApi.remove("finance", entry.id);
                      toast.success("Lançamento excluído", "A movimentação foi removida."); await refresh();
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
          <div className="finance-table-footer"><span>{filteredEntries.length} lançamento{filteredEntries.length === 1 ? "" : "s"}</span><strong>Saldo do mês: {currency(balance)}</strong></div>
          </div>
        </section>
        {importing && <p className="muted" role="status">Importando lançamentos…</p>}
        <section className="panel finance-history-panel" aria-labelledby="finance-history-title"><h2 id="finance-history-title">Histórico financeiro</h2>{historyQuery.isPending ? <p className="muted">Carregando histórico…</p> : <div className="finance-history-list">{(historyQuery.data ?? []).slice(0, 12).map((item) => <div key={item.id}><span>{item.action.replace("FINANCE_", "").toLowerCase()}</span><small>{item.actor?.name ?? "Usuário"} · {new Date(item.createdAt).toLocaleString("pt-BR")}</small></div>)}</div>}</section>
      </AsyncState>
    </div>
  );
}
