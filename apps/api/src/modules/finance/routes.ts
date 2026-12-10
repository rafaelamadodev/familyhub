import { z } from "zod";
import type { FastifyInstance } from "fastify";
import { db } from "../../db.js";
import { storeFile, fileUrl } from "../documents/storage.js";
import { parseCsvLine, parseFinanceAmount } from "./rules.js";
import { requireUser } from "../../plugins/auth.js";
import {
  audit,
  familyQuery,
  HttpError,
  idParams,
  membership,
  nextOccurrence,
  verified,
} from "../../shared/domain.js";
const fields = z
  .object({
    description: z.string().trim().min(1).max(180),
    amount: z.number().positive().max(999999999).multipleOf(0.01),
    category: z.string().trim().min(1).max(80),
    competence: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
    kind: z.enum(["EXPENSE", "INCOME"]).default("EXPENSE"),
    status: z.enum(["PLANNED", "PAID", "CANCELLED"]).default("PLANNED"),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    paidAt: z.string().datetime().nullable().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    recurrence: z.enum(["MONTHLY"]).nullable().optional(),
  })
  .strict();
const monthDate = (value: string) => new Date(value + "-01T00:00:00Z");
const dayDate = (value: string | null | undefined) => value ? new Date(value + "T00:00:00Z") : value;
const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const budgetFields = z.object({
  familyId: z.string().uuid(),
  category: z.string().trim().min(1).max(80),
  month: monthSchema,
  amount: z.number().positive().max(999999999).multipleOf(0.01),
}).strict();
const receiptUpload = z.object({ filename: z.string().max(180), mime: z.enum(["application/pdf", "image/jpeg", "image/png"]), base64: z.string().max(14_000_000) });
export async function registerFinanceRoutes(app: FastifyInstance) {
  app.delete("/api/v1/finance/:id/receipt", async (request) => {
    const user = await requireUser(request); verified(user);
    const { id } = idParams.parse(request.params);
    const entry = await db.financialEntry.findUnique({ where: { id }, include: { document: true } });
    if (!entry) throw new HttpError(404, "Lançamento não encontrado");
    await membership(user.id, entry.familyId, true, "finance");
    if (!entry.document) throw new HttpError(404, "Comprovante não encontrado");
    await db.$transaction(async (tx) => { await tx.objectDeletionJob.create({ data: { objectKey: entry.document!.objectKey } }); await tx.document.delete({ where: { id: entry.document!.id } }); await audit(tx, user.id, entry.familyId, "FINANCE_RECEIPT_DELETED", "FinancialEntry", id); });
    return { message: "Comprovante removido" };
  });
  app.post("/api/v1/finance/:id/receipt", { bodyLimit: 15_000_000 }, async (request, reply) => {
    const user = await requireUser(request);
    verified(user);
    const { id } = idParams.parse(request.params);
    const entry = await db.financialEntry.findUnique({ where: { id } });
    if (!entry) throw new HttpError(404, "Lançamento não encontrado");
    await membership(user.id, entry.familyId, true, "finance");
    const file = receiptUpload.parse(request.body);
    const stored = await storeFile(file.base64, file.mime, file.filename);
    try {
      const result = await db.$transaction(async (tx) => {
        const document = await tx.document.create({ data: { familyId: entry.familyId, name: file.filename, category: "FINANCE", ...stored } });
        await tx.financialEntry.update({ where: { id }, data: { documentId: document.id } });
        await audit(tx, user.id, entry.familyId, "FINANCE_RECEIPT_ATTACHED", "FinancialEntry", id);
        return { documentId: document.id };
      });
      return reply.code(201).send(result);
    } catch (error) {
      await db.objectDeletionJob.create({ data: { objectKey: stored.objectKey } });
      throw error;
    }
  });
  app.get("/api/v1/finance/:id/receipt", async (request) => {
    const user = await requireUser(request);
    verified(user);
    const { id } = idParams.parse(request.params);
    const entry = await db.financialEntry.findUnique({ where: { id }, include: { document: true } });
    if (!entry) throw new HttpError(404, "Lançamento não encontrado");
    await membership(user.id, entry.familyId, false, "finance");
    if (!entry.document) throw new HttpError(404, "Este lançamento não possui comprovante");
    return { url: await fileUrl(entry.document.objectKey), expiresIn: 60 };
  });
  app.get("/api/v1/finance/history", async (request) => {
    const user = await requireUser(request);
    verified(user);
    const { familyId } = familyQuery.parse(request.query);
    await membership(user.id, familyId, false, "finance");
    return db.auditLog.findMany({ where: { familyId, entity: "FinancialEntry" }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, action: true, entityId: true, createdAt: true, actor: { select: { name: true } } } });
  });
  app.get("/api/v1/finance/summary", async (request) => {
    const user = await requireUser(request);
    verified(user);
    const { familyId, year } = familyQuery.extend({ year: z.string().regex(/^\d{4}$/) }).parse(request.query);
    await membership(user.id, familyId, false, "finance");
    const start = new Date(`${year}-01-01T00:00:00Z`);
    const end = new Date(`${Number(year) + 1}-01-01T00:00:00Z`);
    const entries = await db.financialEntry.findMany({ where: { familyId, competence: { gte: start, lt: end } }, orderBy: { competence: "asc" } });
    return Array.from({ length: 12 }, (_, index) => {
      const month = `${year}-${String(index + 1).padStart(2, "0")}`;
      const rows = entries.filter((entry) => entry.competence.toISOString().slice(0, 7) === month && entry.status !== "CANCELLED");
      const income = rows.filter((entry) => entry.kind === "INCOME").reduce((sum, entry) => sum + Number(entry.amount), 0);
      const expense = rows.filter((entry) => entry.kind === "EXPENSE").reduce((sum, entry) => sum + Number(entry.amount), 0);
      return { month, income, expense, balance: income - expense, count: rows.length };
    });
  });
  app.get("/api/v1/finance/matrix", async (request) => {
    const user = await requireUser(request);
    verified(user);
    const { familyId, year } = familyQuery.extend({ year: z.string().regex(/^\d{4}$/) }).parse(request.query);
    await membership(user.id, familyId, false, "finance");
    const start = new Date(`${year}-01-01T00:00:00Z`);
    const end = new Date(`${Number(year) + 1}-01-01T00:00:00Z`);
    const entries = await db.financialEntry.findMany({ where: { familyId, competence: { gte: start, lt: end }, status: { not: "CANCELLED" } } });
    const categories = Array.from(new Set(entries.map((entry) => `${entry.kind}:${entry.category}`))).sort();
    const currentYear = new Date().getUTCFullYear() === Number(year);
    const firstMonth = currentYear ? new Date().getUTCMonth() : 0;
    const indexes = Array.from({ length: 12 }, (_, offset) => (firstMonth + offset) % 12);
    return { months: indexes.map((index) => `${year}-${String(index + 1).padStart(2, "0")}`), rows: categories.map((key) => { const [kind, category] = key.split(":"); return { kind, category, values: indexes.map((index) => entries.filter((entry) => entry.kind === kind && entry.category === category && entry.competence.getUTCMonth() === index).reduce((sum, entry) => sum + Number(entry.amount), 0)) }; }) };
  });
  app.get("/api/v1/finance/budgets", async (request) => {
    const user = await requireUser(request);
    verified(user);
    const { familyId, month } = familyQuery.extend({ month: monthSchema }).parse(request.query);
    await membership(user.id, familyId, false, "finance");
    const start = monthDate(month);
    const [budgets, entries] = await db.$transaction([
      db.financialBudget.findMany({ where: { familyId, month: start }, orderBy: { category: "asc" } }),
      db.financialEntry.findMany({ where: { familyId, competence: start, kind: "EXPENSE", status: { not: "CANCELLED" } } }),
    ]);
    return budgets.map((budget) => ({
      ...budget,
      spent: entries.filter((entry) => entry.category === budget.category).reduce((sum, entry) => sum + Number(entry.amount), 0),
    }));
  });
  app.post("/api/v1/finance/budgets", async (request, reply) => {
    const user = await requireUser(request);
    verified(user);
    const { familyId, month, ...data } = budgetFields.parse(request.body);
    await membership(user.id, familyId, true, "finance");
    const budget = await db.financialBudget.upsert({
      where: { familyId_category_month: { familyId, category: data.category, month: monthDate(month) } },
      update: { amount: data.amount },
      create: { ...data, familyId, month: monthDate(month) },
    });
    return reply.code(201).send(budget);
  });
  app.delete("/api/v1/finance/budgets/:id", async (request) => {
    const user = await requireUser(request);
    verified(user);
    const { id } = idParams.parse(request.params);
    const budget = await db.financialBudget.findUnique({ where: { id } });
    if (!budget) throw new HttpError(404, "Orçamento não encontrado");
    await membership(user.id, budget.familyId, true, "finance");
    await db.financialBudget.delete({ where: { id } });
    return { message: "Orçamento excluído" };
  });
  app.get("/api/v1/finance", async (request) => {
    const user = await requireUser(request);
    verified(user);
    const { familyId, month } = familyQuery
      .extend({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) })
      .parse(request.query);
    await membership(user.id, familyId, false, "finance");
    return db.$transaction(async (tx) => {
      await audit(tx, user.id, familyId, "FINANCE_READ", "FinancialEntry");
      const entries = await tx.financialEntry.findMany({
        where: { familyId, competence: monthDate(month) },
        orderBy: { createdAt: "desc" },
        take: 500,
      });
      return {
        entries,
        total:
          entries
            .filter((item) => item.status !== "CANCELLED" && item.kind === "EXPENSE")
            .reduce((sum, item) => sum + Math.round(Number(item.amount) * 100), 0) / 100,
        incomeTotal: entries
          .filter((item) => item.status !== "CANCELLED" && item.kind === "INCOME")
          .reduce((sum, item) => sum + Math.round(Number(item.amount) * 100), 0) / 100,
      };
    });
  });
  app.post("/api/v1/finance", async (request, reply) => {
    const user = await requireUser(request);
    verified(user);
    const { familyId, competence, ...body } = fields
      .extend({ familyId: z.string().uuid() })
      .parse(request.body);
    await membership(user.id, familyId, true, "finance");
    const result = await db.$transaction(async (tx) => {
      const entry = await tx.financialEntry.create({
        data: { ...body, familyId, competence: monthDate(competence), dueDate: dayDate(body.dueDate), paidAt: body.paidAt ? new Date(body.paidAt) : body.paidAt },
      });
      if (entry.status === "PAID" && entry.recurrence === "MONTHLY")
        await tx.financialEntry.create({
          data: {
            familyId,
            description: entry.description,
            amount: entry.amount,
            category: entry.category,
            kind: entry.kind,
            recurrence: entry.recurrence,
            occurrenceOf: entry.id,
            competence: nextOccurrence(entry.competence, "MONTHLY", "UTC"),
          },
        });
      await audit(tx, user.id, familyId, "FINANCE_CREATED", "FinancialEntry", entry.id);
      return entry;
    });
    return reply.code(201).send(result);
  });
  app.post("/api/v1/finance/:id/duplicate", async (request, reply) => {
    const user = await requireUser(request);
    verified(user);
    const { id } = idParams.parse(request.params);
    const original = await db.financialEntry.findUnique({ where: { id } });
    if (!original) throw new HttpError(404, "Lançamento não encontrado");
    await membership(user.id, original.familyId, true, "finance");
    const entry = await db.financialEntry.create({ data: { familyId: original.familyId, description: original.description + " (cópia)", amount: original.amount, category: original.category, competence: original.competence, kind: original.kind, status: "PLANNED", dueDate: original.dueDate, notes: original.notes, recurrence: null } });
    await audit(db, user.id, original.familyId, "FINANCE_DUPLICATED", "FinancialEntry", entry.id);
    return reply.code(201).send(entry);
  });
  app.post("/api/v1/finance/import", async (request, reply) => {
    const user = await requireUser(request);
    verified(user);
    const body = z.object({ familyId: z.string().uuid(), csv: z.string().max(1_000_000) }).parse(request.body);
    await membership(user.id, body.familyId, true, "finance");
    const lines = body.csv.split(/\r?\n/).filter(Boolean);
    const rows = lines.slice(lines[0]?.toLowerCase().includes("descricao") ? 1 : 0);
    const created = [];
    for (const line of rows) {
      const cells = parseCsvLine(line);
      if (cells.length < 4) continue;
      const [description, amount, category, competence] = cells;
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(competence)) continue;
      created.push(await db.financialEntry.create({ data: { familyId: body.familyId, description: description.slice(0, 180), amount: parseFinanceAmount(amount), category: category.slice(0, 80), competence: monthDate(competence), kind: cells[4] === "INCOME" ? "INCOME" : "EXPENSE", status: "PLANNED" } }));
    }
    return reply.code(201).send({ imported: created.length });
  });
  app.patch("/api/v1/finance/:id", async (request) => {
    const user = await requireUser(request);
    verified(user);
    const { id } = idParams.parse(request.params);
    const { competence, ...body } = fields.partial().parse(request.body);
    const original = await db.financialEntry.findUnique({ where: { id } });
    if (!original) throw new HttpError(404, "Conta não encontrada");
    await membership(user.id, original.familyId, true, "finance");
    return db.$transaction(async (tx) => {
      const count = await tx.financialEntry.updateMany({
        where: { id, updatedAt: original.updatedAt },
        data: { ...body, competence: competence ? monthDate(competence) : undefined, dueDate: body.dueDate === undefined ? undefined : dayDate(body.dueDate), paidAt: body.paidAt === undefined || body.paidAt === null ? body.paidAt : new Date(body.paidAt) },
      });
      if (!count.count) throw new HttpError(409, "A conta foi alterada. Atualize a tela.");
      const entry = await tx.financialEntry.findUniqueOrThrow({ where: { id } });
      if (entry.status === "PAID" && entry.recurrence === "MONTHLY")
        await tx.financialEntry.upsert({
          where: { occurrenceOf: id },
          update: {},
          create: {
            familyId: entry.familyId,
            description: entry.description,
            amount: entry.amount,
            category: entry.category,
            kind: entry.kind,
            recurrence: entry.recurrence,
            occurrenceOf: id,
            competence: nextOccurrence(entry.competence, "MONTHLY", "UTC"),
          },
        });
      await audit(tx, user.id, original.familyId, "FINANCE_UPDATED", "FinancialEntry", id);
      return entry;
    });
  });
  app.delete("/api/v1/finance/:id", async (request) => {
    const user = await requireUser(request);
    verified(user);
    const { id } = idParams.parse(request.params);
    const entry = await db.financialEntry.findUnique({ where: { id } });
    if (!entry) throw new HttpError(404, "Conta não encontrada");
    await membership(user.id, entry.familyId, true, "finance");
    await db.$transaction(async (tx) => {
      await tx.financialEntry.delete({ where: { id } });
      await audit(tx, user.id, entry.familyId, "FINANCE_DELETED", "FinancialEntry", id);
    });
    return { message: "Conta excluída" };
  });
  app.post("/api/v1/finance/export", async (request, reply) => {
    const user = await requireUser(request);
    verified(user);
    const { familyId, format, month, category, kind } = familyQuery
      .extend({ format: z.enum(["json", "csv"]), month: monthSchema.optional(), category: z.string().max(80).optional(), kind: z.enum(["EXPENSE", "INCOME"]).optional() })
      .parse(request.body);
    await membership(user.id, familyId, false, "finance");
    const records = await db.$transaction(async (tx) => {
      await audit(tx, user.id, familyId, "FINANCE_EXPORTED", "FinancialEntry");
      return tx.financialEntry.findMany({ where: { familyId, ...(month ? { competence: monthDate(month) } : {}), ...(category ? { category } : {}), ...(kind ? { kind } : {}) } });
    });
    if (format === "json") return records;
    const escape = (value: unknown) =>
      '"' +
      String(value)
        .replace(/^[=+@-]/, "'$&")
        .replace(/"/g, '""') +
      '"';
    return reply
      .type("text/csv; charset=utf-8")
      .header("Content-Disposition", 'attachment; filename="financeiro.csv"')
      .send(
        [
          "descricao,valor,categoria,competencia,tipo,status,vencimento,pago_em,observacoes",
          ...records.map((row) =>
            [row.description, row.amount, row.category, row.competence.toISOString().slice(0, 7), row.kind, row.status, row.dueDate?.toISOString().slice(0, 10) ?? "", row.paidAt?.toISOString() ?? "", row.notes ?? ""]
              .map(escape)
              .join(","),
          ),
        ].join("\r\n"),
      );
  });
}
