-- Bo sung anh bia, co an/hien va thoi diem cap nhat cho bang blog_posts
ALTER TABLE blog_posts
    ADD COLUMN IF NOT EXISTS cover_image_url TEXT,
    ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_blog_posts_published ON blog_posts (is_published, id DESC);
