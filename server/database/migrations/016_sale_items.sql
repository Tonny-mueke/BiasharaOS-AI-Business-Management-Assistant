CREATE TABLE sale_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  business_id BIGINT UNSIGNED NOT NULL,
  sale_id BIGINT UNSIGNED NOT NULL,
  item_id BIGINT UNSIGNED NOT NULL,
  item_name VARCHAR(150) NOT NULL,
  item_type ENUM('product', 'service') NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  unit_price DECIMAL(12,2) NOT NULL,
  unit_cost DECIMAL(12,2) NOT NULL DEFAULT 0,
  line_total DECIMAL(12,2) NOT NULL,
  KEY idx_sale_items_sale (business_id, sale_id),
  KEY idx_sale_items_item (business_id, item_id),
  CONSTRAINT fk_sale_items_sale FOREIGN KEY (business_id, sale_id) REFERENCES sales (business_id, id),
  CONSTRAINT fk_sale_items_item FOREIGN KEY (business_id, item_id) REFERENCES items (business_id, id),
  CONSTRAINT chk_sale_items_money CHECK (
    quantity > 0 AND unit_price >= 0 AND unit_cost >= 0 AND line_total = unit_price * quantity)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
