-- AlterEnum
ALTER TYPE "JobType" ADD VALUE 'AUTOCLIP';

-- AlterTable
ALTER TABLE "clips" ADD COLUMN     "name" TEXT,
ADD COLUMN     "output_data" JSONB,
ALTER COLUMN "user_id" DROP NOT NULL;

-- AlterTable
ALTER TABLE "projects" ADD COLUMN     "metadata" JSONB;
