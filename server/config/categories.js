// One shared application; a category only changes which parts are switched on
// and what they are called. The categories themselves live in the database
// (table business_categories) so a platform administrator can manage them.
const COMMON = ['dashboard', 'items', 'sales', 'customers', 'expenses', 'reports']

export function modulesFor(inventoryEnabled) {
  return inventoryEnabled ? [...COMMON, 'inventory'] : [...COMMON]
}
