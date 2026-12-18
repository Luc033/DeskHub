-- Three modifiers x ten digits, including inactive rows. No count-then-insert race.
CREATE TABLE "DescriptionShortcut" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "name" VARCHAR(80) NOT NULL CHECK ("name" ~ '[^[:space:]]' AND "name" !~ '[[:cntrl:]]'),
  "description" VARCHAR(500) NOT NULL CHECK ("description" ~ '[^[:space:]]' AND "description" !~ '[[:cntrl:]]'),
  "type" TEXT NOT NULL DEFAULT 'both' CHECK ("type" IN ('phone','ticket','both')),
  "modifier" TEXT NOT NULL DEFAULT 'none' CHECK ("modifier" IN ('none','shift','ctrl_shift')),
  "digit" INTEGER NOT NULL CHECK ("digit" BETWEEN 0 AND 9),
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  UNIQUE ("userId","modifier","digit")
);
