-- The customer's photo or PDF of the vehicle grant (geran, VOC). The file is in R2 under geran_key.
-- It is private: only its owner and staff may open it. The Worker clears geran_key when the file is due for deletion.
ALTER TABLE orders ADD COLUMN geran_key TEXT;
ALTER TABLE orders ADD COLUMN geran_type TEXT CHECK (geran_type IN ('image/jpeg','image/png','application/pdf'));
ALTER TABLE orders ADD COLUMN geran_deleted_at TEXT;

-- A recheck fee is due when a JPJ check failed because of the customer's details. Empty when nothing is due.
ALTER TABLE orders ADD COLUMN recheck_fee_sen INTEGER CHECK (recheck_fee_sen > 0);
-- Payments were one per order. Recheck fees need their own, so the table is made again. It was still empty.
DROP TABLE payments;
CREATE TABLE payments (id TEXT PRIMARY KEY NOT NULL, order_id TEXT NOT NULL REFERENCES orders(id), kind TEXT NOT NULL CHECK (kind IN ('order','recheck')), amount_sen INTEGER NOT NULL CHECK (amount_sen > 0), status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified')), environment TEXT CHECK (environment IN ('live','sandbox','fake')), bill_code TEXT UNIQUE, provider_reference TEXT UNIQUE, verified_at TEXT, created_at TEXT NOT NULL);
CREATE INDEX payments_order ON payments(order_id);
CREATE UNIQUE INDEX payments_one_order ON payments(order_id) WHERE kind = 'order';
CREATE UNIQUE INDEX payments_one_open_recheck ON payments(order_id) WHERE kind = 'recheck' AND status = 'pending';
