const keywordToCategory = new Map([
  ['salary', 'Payroll'],
  ['payroll', 'Payroll'],
  ['wage', 'Payroll'],
  ['electricity', 'Utilities'],
  ['power', 'Utilities'],
  ['water', 'Utilities'],
  ['internet', 'Utilities'],
  ['rent', 'Rent'],
  ['maintenance', 'Maintenance'],
  ['software', 'Software'],
  ['subscription', 'Software'],
  ['vendor', 'Vendors'],
  ['supplies', 'Operations'],
  // Marketing / Business Development
  ['marketing', 'Business Development'],
  ['ads', 'Business Development'],
  ['advertising', 'Business Development'],
  ['campaign', 'Business Development'],
  ['promotion', 'Business Development'],
]);

export function autoCategorize(text) {
  if (!text) return undefined;
  const lower = String(text).toLowerCase();
  for (const [keyword, category] of keywordToCategory.entries()) {
    if (lower.includes(keyword)) return category;
  }
  return undefined;
}

export function getCategoryMap() {
  return keywordToCategory;
}


