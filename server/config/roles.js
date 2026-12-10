// Roles that may create and change products and services, and see purchase costs.
export const ITEM_MANAGERS = ['owner', 'manager', 'inventory_manager']

// Roles that may record sales; owners and managers also see every sale and may give discounts.
export const SALES_ROLES = ['owner', 'manager', 'cashier', 'salesperson']
export const SALES_VIEW_ALL = ['owner', 'manager']
export const EXPENSE_ROLES = ['owner', 'manager']
