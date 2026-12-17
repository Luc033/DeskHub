CREATE TABLE "UserKpiSetting" (
    "userId" TEXT PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "dailyCallTarget" INTEGER NOT NULL,
    "dailyTicketTarget" INTEGER NOT NULL,
    "attendanceRateTarget" DECIMAL(5,2) NOT NULL,
    "dailyPauseLimitMins" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL
);
