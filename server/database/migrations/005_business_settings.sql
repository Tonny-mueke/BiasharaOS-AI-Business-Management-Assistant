CREATE TABLE business_settings (
  business_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
  sells ENUM('products', 'services', 'both') NOT NULL,
  inventory_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  timezone VARCHAR(64) NOT NULL DEFAULT 'Africa/Nairobi',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_settings_business FOREIGN KEY (business_id) REFERENCES businesses (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
