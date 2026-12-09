const LABELS = {
  'business.registered': 'Business registered',
  'business.status_changed': 'Status changed',
  'category.created': 'Category created',
  'category.updated': 'Category updated',
}

export const actionLabel = (action) => LABELS[action] ?? action
