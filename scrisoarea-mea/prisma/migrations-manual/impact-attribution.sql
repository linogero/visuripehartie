CREATE TABLE IF NOT EXISTS "ImpactAttribution" (
    "scrisoareId" TEXT NOT NULL PRIMARY KEY,
    "displayName" TEXT,
    "consentAt" DATETIME,
    "deliveredAt" DATETIME,
    CONSTRAINT "ImpactAttribution_scrisoareId_fkey"
      FOREIGN KEY ("scrisoareId") REFERENCES "Scrisoare" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
