CREATE TABLE "FinancialBudget" (
    "id" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "month" TIMESTAMP(3) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "FinancialBudget_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "FinancialBudget_familyId_category_month_key" ON "FinancialBudget"("familyId", "category", "month");
CREATE INDEX "FinancialBudget_familyId_month_idx" ON "FinancialBudget"("familyId", "month");
ALTER TABLE "FinancialBudget" ADD CONSTRAINT "FinancialBudget_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "Family"("id") ON DELETE CASCADE ON UPDATE CASCADE;
