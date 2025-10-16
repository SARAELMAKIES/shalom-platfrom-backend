-- db/migrations/20250911_update_report_status_enum.sql

ALTER TABLE reports MODIFY COLUMN status ENUM('open', 'in_review', 'pending_action', 'resolved') DEFAULT 'open';
