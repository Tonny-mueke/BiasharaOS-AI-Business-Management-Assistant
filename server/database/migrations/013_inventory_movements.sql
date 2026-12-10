CREATE TABLE inventory_movements (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  business_id BIGINT UNSIGNED NOT NULL,
  item_id BIGINT UNSIGNED NOT NULL,
  movement_type ENUM('opening', 'sale', 'adjustment_in', 'adjustment_out') NOT NULL,
  quantity_change INT NOT NULL,
  quantity_after INT UNSIGNED NOT NULL,
  reason VARCHAR(200) NULL,
  reference_type VARCHAR(30) NULL,
  reference_id BIGINT UNSIGNED NULL,
  created_by BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_movements_item (business_id, item_id, id),
  KEY idx_movements_reference (business_id, reference_type, reference_id),
  CONSTRAINT fk_movements_item FOREIGN KEY (business_id, item_id) REFERENCES items (business_id, id),
  CONSTRAINT fk_movements_user FOREIGN KEY (created_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
