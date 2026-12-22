-- Staff need the emailed link and a password. Only a scrypt hash is kept. Empty until they choose one.
ALTER TABLE staff ADD COLUMN password_hash TEXT;
-- A session acts as staff only until this time, set when the password is entered. Until then it is an ordinary customer.
ALTER TABLE sessions ADD COLUMN staff_until TEXT;
