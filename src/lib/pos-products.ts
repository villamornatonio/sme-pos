export type SearchableProduct = {
  id: string;
  categoryId: string;
  name: string;
  sku: string;
};

export function indexProducts<T extends SearchableProduct>(products: T[]) {
  return products.map((product) => ({
    product,
    searchText: `${product.name} ${product.sku}`.toLocaleLowerCase(),
  }));
}

export function filterProducts<T extends SearchableProduct>(
  indexedProducts: ReturnType<typeof indexProducts<T>>,
  query: string,
  category: string,
) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  return indexedProducts
    .filter(
      ({ product, searchText }) =>
        (category === "all" || product.categoryId === category) &&
        (!normalizedQuery || searchText.includes(normalizedQuery)),
    )
    .map(({ product }) => product);
}
