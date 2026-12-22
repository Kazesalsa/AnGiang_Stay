-- Homestay media & details (nullable, backwards compatible). gallery_urls stores a JSON array of strings.
ALTER TABLE homestays
    ADD COLUMN address       VARCHAR(255) NULL,
    ADD COLUMN description   TEXT         NULL,
    ADD COLUMN thumbnail_url TEXT         NULL,
    ADD COLUMN gallery_urls  TEXT         NULL;
