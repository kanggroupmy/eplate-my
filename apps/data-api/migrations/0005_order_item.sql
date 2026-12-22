-- What the order is for: a new set, or a replacement part. Names and prices are in website/lib/domain.ts.
ALTER TABLE orders ADD COLUMN item TEXT NOT NULL DEFAULT 'set' CHECK (item IN ('set','rear','front','both','rfid','rfid_rear','rfid_front'));
