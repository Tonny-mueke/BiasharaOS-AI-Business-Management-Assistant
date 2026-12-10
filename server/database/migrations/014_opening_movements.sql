INSERT INTO inventory_movements
  (business_id, item_id, movement_type, quantity_change, quantity_after, reason, created_by)
SELECT i.business_id, i.id, 'opening', i.quantity, i.quantity, 'Opening balance', o.user_id
  FROM items i
  JOIN business_settings s ON s.business_id = i.business_id
  JOIN (SELECT business_id, MIN(user_id) AS user_id
          FROM business_memberships WHERE role = 'owner' GROUP BY business_id) o
    ON o.business_id = i.business_id
 WHERE i.item_type = 'product' AND s.inventory_enabled = TRUE
