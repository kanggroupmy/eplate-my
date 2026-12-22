-- Order system for eplate.my on Cloudflare D1. Money is whole sen. Times are ISO 8601 UTC text.
-- Rules live in website/lib/orders.ts. Constraints and triggers here stop what two requests at once could break.
CREATE TABLE users (id TEXT PRIMARY KEY NOT NULL, email TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL);
CREATE TABLE staff (user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id), role TEXT NOT NULL CHECK (role IN ('admin','operator','installer')), created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
CREATE TABLE login_tokens (token_hash TEXT PRIMARY KEY NOT NULL, email TEXT NOT NULL, expires_at TEXT NOT NULL, used_at TEXT);
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL REFERENCES users(id), expires_at TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE rate_limits (key TEXT PRIMARY KEY NOT NULL, count INTEGER NOT NULL, reset_at TEXT NOT NULL);

CREATE TABLE orders (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL CHECK (status IN ('draft','payment_pending','admin_review','details_needed','submitted_to_jpjeplate','in_production','arrived_workshop','appointment_scheduled','installed','cancelled')),
  -- The details the JPJePlate dealer portal asks for. owner_id_number is an IC or SSM number: show it only to its owner and staff.
  vehicle_registration TEXT NOT NULL,
  vehicle_brand TEXT NOT NULL,
  registration_date TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  owner_phone TEXT NOT NULL,
  owner_id_number TEXT NOT NULL,
  price_sen INTEGER NOT NULL CHECK (price_sen > 0),
  replacement_for TEXT REFERENCES orders(id),
  seq INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX orders_user ON orders(user_id, created_at);
CREATE INDEX orders_status ON orders(status, created_at);
CREATE UNIQUE INDEX orders_one_draft ON orders(user_id, vehicle_registration) WHERE status = 'draft' AND replacement_for IS NULL;

CREATE TABLE payments (id TEXT PRIMARY KEY NOT NULL, order_id TEXT NOT NULL UNIQUE REFERENCES orders(id), amount_sen INTEGER NOT NULL CHECK (amount_sen > 0), status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified')), environment TEXT CHECK (environment IN ('live','sandbox','fake')), bill_code TEXT UNIQUE, provider_reference TEXT UNIQUE, verified_at TEXT, created_at TEXT NOT NULL);
CREATE TABLE invoices (id TEXT PRIMARY KEY NOT NULL, order_id TEXT NOT NULL UNIQUE REFERENCES orders(id), invoice_number TEXT NOT NULL UNIQUE, amount_sen INTEGER NOT NULL, issued_by TEXT REFERENCES users(id), created_at TEXT NOT NULL);

CREATE TABLE appointment_slots (id TEXT PRIMARY KEY NOT NULL, starts_at TEXT NOT NULL UNIQUE, capacity INTEGER NOT NULL CHECK (capacity BETWEEN 1 AND 20), active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)));
CREATE TABLE appointments (id TEXT PRIMARY KEY NOT NULL, order_id TEXT NOT NULL REFERENCES orders(id), slot_id TEXT NOT NULL REFERENCES appointment_slots(id), scheduled_at TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)), created_by TEXT REFERENCES users(id), created_at TEXT NOT NULL);
CREATE UNIQUE INDEX appointments_one_active ON appointments(order_id) WHERE active = 1;
CREATE INDEX appointments_slot ON appointments(slot_id, active);
CREATE TRIGGER appointments_capacity BEFORE INSERT ON appointments WHEN NEW.active = 1 BEGIN
  SELECT RAISE(ABORT, 'SLOT_UNAVAILABLE') WHERE NOT EXISTS (SELECT 1 FROM appointment_slots s WHERE s.id = NEW.slot_id AND s.active = 1 AND s.capacity > (SELECT count(*) FROM appointments a WHERE a.slot_id = NEW.slot_id AND a.active = 1));
END;

CREATE TABLE order_status_events (id TEXT PRIMARY KEY NOT NULL, order_id TEXT NOT NULL REFERENCES orders(id), status TEXT NOT NULL, previous_status TEXT, note TEXT, created_by TEXT REFERENCES users(id), created_at TEXT NOT NULL);
CREATE INDEX order_status_events_order ON order_status_events(order_id, created_at);
CREATE TABLE admin_notes (id TEXT PRIMARY KEY NOT NULL, order_id TEXT NOT NULL REFERENCES orders(id), note TEXT NOT NULL, customer_visible INTEGER NOT NULL DEFAULT 0, created_by TEXT REFERENCES users(id), created_at TEXT NOT NULL);
CREATE INDEX admin_notes_order ON admin_notes(order_id, created_at);

-- Every change to an order writes one row with the order's next number. If two requests start from the same
-- version, the second hits UNIQUE(order_id, seq) and D1 rolls back its whole batch.
CREATE TABLE audit_events (id TEXT PRIMARY KEY NOT NULL, order_id TEXT REFERENCES orders(id), seq INTEGER, actor_id TEXT REFERENCES users(id), action TEXT NOT NULL, details TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL, UNIQUE (order_id, seq));
CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit_events BEGIN SELECT RAISE(ABORT, 'Audit records are immutable'); END;
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit_events BEGIN SELECT RAISE(ABORT, 'Audit records are immutable'); END;
CREATE TRIGGER status_events_no_update BEFORE UPDATE ON order_status_events BEGIN SELECT RAISE(ABORT, 'Status history is immutable'); END;
CREATE TRIGGER status_events_no_delete BEFORE DELETE ON order_status_events BEGIN SELECT RAISE(ABORT, 'Status history is immutable'); END;

CREATE TABLE notification_outbox (id TEXT PRIMARY KEY NOT NULL, order_id TEXT NOT NULL REFERENCES orders(id), event TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','sent','failed')), attempts INTEGER NOT NULL DEFAULT 0, next_attempt_at TEXT NOT NULL, locked_at TEXT, lease_token TEXT, provider_message_id TEXT, last_error TEXT, created_at TEXT NOT NULL);
CREATE INDEX notification_outbox_pending ON notification_outbox(status, next_attempt_at);
CREATE INDEX notification_outbox_order ON notification_outbox(order_id);
