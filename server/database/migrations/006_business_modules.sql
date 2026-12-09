CREATE TABLE business_modules (
  business_id BIGINT UNSIGNED NOT NULL,
  module_key VARCHAR(40) NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (business_id, module_key),
  CONSTRAINT fk_modules_business FOREIGN KEY (business_id) REFERENCES businesses (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
