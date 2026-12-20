-- CreateTable
CREATE TABLE IF NOT EXISTS "Volunteer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "userId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'INVITED',
    "identification" TEXT,
    "contractNumber" TEXT,
    "contractDate" TEXT,
    "startDate" TEXT,
    "endDate" TEXT,
    "coordinator" TEXT,
    "representative" TEXT,
    "hostName" TEXT,
    "hostCui" TEXT,
    "hostAddress" TEXT,
    "signedConfirmedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "VolunteerOutreach" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "volunteerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "cui" TEXT NOT NULL,
    "county" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "contactName" TEXT NOT NULL,
    "contactEmail" TEXT NOT NULL,
    "contactPhone" TEXT,
    "contactStatus" TEXT NOT NULL DEFAULT 'CONTACTED',
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "VolunteerOutreach_volunteerId_fkey" FOREIGN KEY ("volunteerId") REFERENCES "Volunteer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "VolunteerLetterIntake" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "outreachId" TEXT NOT NULL,
    "childAlias" TEXT NOT NULL,
    "childAge" INTEGER NOT NULL,
    "story" TEXT NOT NULL,
    "wishList" TEXT NOT NULL,
    "authorization" TEXT NOT NULL,
    "image" BLOB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reviewNote" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" DATETIME,
    "scrisoareId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VolunteerLetterIntake_outreachId_fkey" FOREIGN KEY ("outreachId") REFERENCES "VolunteerOutreach" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "VolunteerWorkLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "volunteerId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "minutes" INTEGER NOT NULL,
    "activity" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reviewNote" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VolunteerWorkLog_volunteerId_fkey" FOREIGN KEY ("volunteerId") REFERENCES "Volunteer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "VolunteerCertificate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "volunteerId" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "issuedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "minutes" INTEGER NOT NULL,
    "report" TEXT NOT NULL,
    "skills" TEXT NOT NULL,
    "issuedById" TEXT NOT NULL,
    "revokedAt" DATETIME,
    CONSTRAINT "VolunteerCertificate_volunteerId_fkey" FOREIGN KEY ("volunteerId") REFERENCES "Volunteer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "Volunteer_email_key" ON "Volunteer"("email");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "Volunteer_userId_key" ON "Volunteer"("userId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "Volunteer_contractNumber_key" ON "Volunteer"("contractNumber");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "VolunteerOutreach_volunteerId_idx" ON "VolunteerOutreach"("volunteerId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "VolunteerLetterIntake_scrisoareId_key" ON "VolunteerLetterIntake"("scrisoareId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "VolunteerLetterIntake_outreachId_status_idx" ON "VolunteerLetterIntake"("outreachId", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "VolunteerWorkLog_status_idx" ON "VolunteerWorkLog"("status");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "VolunteerWorkLog_volunteerId_day_key" ON "VolunteerWorkLog"("volunteerId", "day");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "VolunteerCertificate_volunteerId_key" ON "VolunteerCertificate"("volunteerId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "VolunteerCertificate_number_key" ON "VolunteerCertificate"("number");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "VolunteerCertificate_code_key" ON "VolunteerCertificate"("code");

CREATE TABLE IF NOT EXISTS "VolunteerInvitation" (
    "volunteerId" TEXT NOT NULL PRIMARY KEY,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attemptedAt" DATETIME,
    "sentAt" DATETIME,
    "providerId" TEXT,
    CONSTRAINT "VolunteerInvitation_volunteerId_fkey" FOREIGN KEY ("volunteerId") REFERENCES "Volunteer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "VolunteerAgreement" (
    "volunteerId" TEXT NOT NULL PRIMARY KEY,
    "mode" TEXT NOT NULL DEFAULT 'TEST',
    "document" TEXT NOT NULL,
    "documentHash" TEXT NOT NULL,
    "hostSigner" TEXT NOT NULL,
    "hostSignerId" TEXT NOT NULL,
    "hostSignedAt" DATETIME NOT NULL,
    "volunteerSigner" TEXT,
    "volunteerSignerId" TEXT,
    "volunteerSignedAt" DATETIME,
    "identification" TEXT,
    "acceptanceHash" TEXT,
    "legalPdf" BLOB,
    "legalAdminId" TEXT,
    "legalConfirmedAt" DATETIME,
    CONSTRAINT "VolunteerAgreement_volunteerId_fkey" FOREIGN KEY ("volunteerId") REFERENCES "Volunteer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "VolunteerInstitutionReview" (
    "outreachId" TEXT NOT NULL PRIMARY KEY,
    "status" TEXT NOT NULL,
    "note" TEXT,
    "reviewedById" TEXT NOT NULL,
    "reviewedAt" DATETIME NOT NULL,
    CONSTRAINT "VolunteerInstitutionReview_outreachId_fkey" FOREIGN KEY ("outreachId") REFERENCES "VolunteerOutreach" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
