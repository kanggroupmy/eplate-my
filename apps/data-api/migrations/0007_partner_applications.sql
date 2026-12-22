-- Workshops in other areas that asked to fit for us, from /partners/. Not connected to orders or accounts.
CREATE TABLE partner_applications (
  id TEXT PRIMARY KEY,
  workshop TEXT NOT NULL,
  contact TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  state TEXT NOT NULL,
  town TEXT NOT NULL,
  ssm TEXT NOT NULL,
  on_jpj_list INTEGER NOT NULL CHECK (on_jpj_list IN (0,1)),
  weekly TEXT NOT NULL,
  created_at TEXT NOT NULL,
  contacted_at TEXT
);
CREATE INDEX partner_applications_created ON partner_applications(created_at);
