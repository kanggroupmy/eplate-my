-- What the customer asked to be called. It can differ from the car owner's name on an order.
ALTER TABLE users ADD COLUMN name TEXT;
-- The name typed when asking for a link. It is copied to the account only once the link is opened.
ALTER TABLE login_tokens ADD COLUMN name TEXT;
