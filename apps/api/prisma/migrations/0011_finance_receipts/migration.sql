ALTER TABLE "FinancialEntry" ADD COLUMN "documentId" TEXT;
CREATE UNIQUE INDEX "FinancialEntry_documentId_key" ON "FinancialEntry"("documentId");
ALTER TABLE "FinancialEntry" ADD CONSTRAINT "FinancialEntry_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE SET NULL ON UPDATE CASCADE;
