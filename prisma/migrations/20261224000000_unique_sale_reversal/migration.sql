-- Enforce the one-reversal-per-sale invariant at the database layer.
CREATE UNIQUE INDEX "SaleReversal_saleId_key" ON "SaleReversal"("saleId");
