ALTER TABLE Donation ADD COLUMN paidAt DATETIME;
UPDATE Donation SET paidAt = updatedAt WHERE status = 'SUCCEEDED' AND paidAt IS NULL;
