ALTER TABLE businesses
  ADD CONSTRAINT fk_business_category FOREIGN KEY (business_category)
  REFERENCES business_categories (category_key)
