CREATE TYPE "FinancialKind" AS ENUM ('EXPENSE', 'INCOME');

ALTER TABLE "FinancialEntry"
ADD COLUMN "kind" "FinancialKind" NOT NULL DEFAULT 'EXPENSE',
ADD COLUMN "dueDate" TIMESTAMP(3),
ADD COLUMN "paidAt" TIMESTAMP(3),
ADD COLUMN "notes" TEXT;

CREATE INDEX "FinancialEntry_familyId_kind_competence_idx"
ON "FinancialEntry"("familyId", "kind", "competence");
