-- CreateTable
CREATE TABLE "Draft" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "targetFormat" TEXT NOT NULL,
    "doc" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);
