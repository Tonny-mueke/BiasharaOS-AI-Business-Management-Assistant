// "Stock you buy to resell" is deliberately not a category: it is a cost of goods sold
// and is counted through item costs, so recording it here too would count it twice.
export const EXPENSE_CATEGORIES = ['rent', 'salaries', 'utilities', 'transport', 'marketing', 'repairs', 'supplies', 'licences_taxes', 'other']
export const EXPENSE_PAYMENT_METHODS = ['cash', 'mpesa', 'card', 'bank', 'other']
export const SALE_PAYMENT_METHODS = ['cash', 'mpesa', 'card', 'other']
