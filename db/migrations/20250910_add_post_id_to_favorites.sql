-- מיגרציה להוספת עמודה post_id לטבלת favorites
ALTER TABLE favorites ADD COLUMN post_id INT NOT NULL AFTER user_id;
-- הוספת אינדקס ו־FOREIGN KEY
ALTER TABLE favorites ADD INDEX idx_post_id (post_id);
ALTER TABLE favorites ADD CONSTRAINT fk_favorites_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE;
