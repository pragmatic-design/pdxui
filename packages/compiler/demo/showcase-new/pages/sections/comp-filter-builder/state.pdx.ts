// The products both filter-builder sections filter. Fixed, not random: the first section starts filtered
// (Electronics under €200), and a random price list could leave it with no row.
export const categories = ['Electronics', 'Clothing', 'Books', 'Home', 'Sports'];
export var products = [];
for (var i = 1; i <= 50; i++) {
  products.push({ id: i, name: 'Product ' + i, category: categories[(i - 1) % 5], price: 10 + (i * 37) % 500, stock: (i * 53) % 200 });
}
