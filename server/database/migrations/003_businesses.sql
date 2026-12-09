CREATE TABLE businesses (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  business_name VARCHAR(150) NOT NULL,
  business_category VARCHAR(40) NOT NULL,
  description VARCHAR(1000) NULL,
  phone VARCHAR(30) NOT NULL,
  email VARCHAR(190) NULL,
  location VARCHAR(190) NOT NULL,
  county VARCHAR(80) NULL,
  currency CHAR(3) NOT NULL DEFAULT 'KES',
  status ENUM('active', 'suspended', 'inactive') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_businesses_status (status),
  KEY idx_businesses_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
