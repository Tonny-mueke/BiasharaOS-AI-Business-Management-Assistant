CREATE TABLE business_memberships (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  business_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  role ENUM('owner', 'manager', 'cashier', 'salesperson', 'inventory_manager', 'employee') NOT NULL,
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_membership (business_id, user_id),
  KEY idx_membership_user (user_id),
  CONSTRAINT fk_membership_business FOREIGN KEY (business_id) REFERENCES businesses (id),
  CONSTRAINT fk_membership_user FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
