-- שינוי ייחודיות בטבלת קטגוריות: ייחודי על name+type
ALTER TABLE categories DROP INDEX name;
ALTER TABLE categories ADD UNIQUE INDEX unique_name_type (name, type);
