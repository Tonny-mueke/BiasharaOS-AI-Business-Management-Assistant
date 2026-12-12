ALTER TABLE sales
  ADD CONSTRAINT fk_sales_customer FOREIGN KEY (business_id, customer_id)
  REFERENCES customers (business_id, id)
