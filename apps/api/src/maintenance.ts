import { db } from "./db.js";
import { deleteFile } from "./modules/documents/storage.js";

let running: Promise<void> | null = null;

export function runMaintenance() {
  if (!running) running = processMaintenance().finally(() => (running = null));
  return running;
}

async function processMaintenance() {
  await createNextFinanceOccurrences();
  const jobs = await db.objectDeletionJob.findMany({ take: 20, orderBy: { createdAt: "asc" } });
  for (const job of jobs) {
    try {
      await deleteFile(job.objectKey);
      await db.objectDeletionJob.delete({ where: { id: job.id } });
    } catch {
      // Keep the job for the next cron invocation.
    }
  }
}

async function createNextFinanceOccurrences() {
  const entries = await db.financialEntry.findMany({
    where: { recurrence: "MONTHLY", status: "PAID", occurrenceOf: null },
    take: 100,
  });
  for (const entry of entries) {
    await db.financialEntry.upsert({
      where: { occurrenceOf: entry.id },
      update: {},
      create: {
        familyId: entry.familyId,
        description: entry.description,
        amount: entry.amount,
        category: entry.category,
        kind: entry.kind,
        recurrence: entry.recurrence,
        occurrenceOf: entry.id,
        competence: new Date(Date.UTC(entry.competence.getUTCFullYear(), entry.competence.getUTCMonth() + 1, 1)),
        dueDate: entry.dueDate ? new Date(Date.UTC(entry.dueDate.getUTCFullYear(), entry.dueDate.getUTCMonth() + 1, entry.dueDate.getUTCDate())) : null,
        notes: entry.notes,
      },
    });
  }
}
