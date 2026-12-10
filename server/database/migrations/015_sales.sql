CREATE TABLE sales (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  business_id BIGINT UNSIGNED NOT NULL,
  reference VARCHAR(30) NOT NULL,
  customer_id BIGINT UNSIGNED NULL,
  recorded_by BIGINT UNSIGNED NOT NULL,
  sale_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  subtotal DECIMAL(12,2) NOT NULL,
  discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  total DECIMAL(12,2) NOT NULL,
  payment_method ENUM('cash', 'mpesa', 'card', 'other') NOT NULL,
  payment_reference VARCHAR(60) NULL,
  payment_status ENUM('paid', 'pending') NOT NULL DEFAULT 'paid',
  status ENUM('completed', 'voided') NOT NULL DEFAULT 'completed',
  idempotency_key CHAR(36) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_sales_reference (business_id, reference),
  UNIQUE KEY uq_sales_key (business_id, idempotency_key),
  UNIQUE KEY uq_sales_business_id (business_id, id),
  KEY idx_sales_date (business_id, sale_date),
  KEY idx_sales_user (business_id, recorded_by, sale_date),
  CONSTRAINT fk_sales_business FOREIGN KEY (business_id) REFERENCES businesses (id),
  CONSTRAINT fk_sales_user FOREIGN KEY (recorded_by) REFERENCES users (id),
  CONSTRAINT chk_sales_money CHECK (
    subtotal >= 0 AND discount_amount >= 0 AND discount_amount <= subtotal
    AND total = subtotal - discount_amount)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
