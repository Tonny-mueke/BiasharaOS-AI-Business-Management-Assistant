// Roles that may create and change products and services, and see purchase costs.
export const ITEM_MANAGERS = ['owner', 'manager', 'inventory_manager']

// Roles that may record sales; owners and managers also see every sale and may give discounts.
export const SALES_ROLES = ['owner', 'manager', 'cashier', 'salesperson']
export const SALES_VIEW_ALL = ['owner', 'manager']
export const EXPENSE_ROLES = ['owner', 'manager']

// Stock can be added or reduced (with a reason) by the same roles that manage items.
export const STOCK_ROLES = ITEM_MANAGERS
// Reports, CSV exports and the AI assistant are for the people who run the business.
export const REPORT_ROLES = ['owner', 'manager']
