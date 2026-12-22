-- The email typed by a customer who ordered without opening a sign-in link. Nobody has checked that it is theirs.
-- Such a guest has their own row in users, with 'guest:<id>' as email, so it never mixes with the real account for that address.
ALTER TABLE users ADD COLUMN guest_email TEXT;
