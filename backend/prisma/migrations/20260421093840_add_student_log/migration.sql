-- DropForeignKey
ALTER TABLE "Log" DROP CONSTRAINT "Log_studentId_fkey";

-- CreateIndex
CREATE INDEX "Log_studentId_createdAt_idx" ON "Log"("studentId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "Log" ADD CONSTRAINT "Log_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
