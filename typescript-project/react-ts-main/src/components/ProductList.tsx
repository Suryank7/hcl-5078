import { use, useState, Suspense } from "react";

import type {
  ProductResponse,
  ProductDetails as ProductDetailsType,
} from "../types/product.types";

import { getProductById } from "../services/product.service";

import ProductCard from "./ProductCard";
import ProductDetails from "./ProductDetails";

interface ProductListProps {
  productsPromise: Promise<ProductResponse>;
}

type SortOption = "default" | "price-low" | "price-high" | "rating";

const ProductList = ({ productsPromise }: ProductListProps) => {
  // Read products API Promise
  const data = use(productsPromise);
  const products = data.products;

  // UI states
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [sortBy, setSortBy] = useState<SortOption>("default");

  // Selected product Promise
  const [selectedProductPromise, setSelectedProductPromise] =
    useState<Promise<ProductDetailsType> | null>(null);

  // Categories
  const categories = [...new Set(products.map((p) => p.category))];

  // Search and category filtering
  let filteredProducts = products.filter((product) => {
    const matchesSearch = product.title
      .toLowerCase()
      .includes(search.toLowerCase());

    const matchesCategory = category === "all" || product.category === category;

    return matchesSearch && matchesCategory;
  });

  // Sorting
  switch (sortBy) {
    case "price-low":
      filteredProducts.sort((a, b) => a.price - b.price);
      break;

    case "price-high":
      filteredProducts.sort((a, b) => b.price - a.price);
      break;

    case "rating":
      filteredProducts.sort((a, b) => b.rating - a.rating);
      break;
  }

  // Show product details
  if (selectedProductPromise) {
    return (
      <Suspense
        fallback={
          <p className="text-center py-20">Loading product details...</p>
        }
      >
        <ProductDetails
          productPromise={selectedProductPromise}
          onBack={() => setSelectedProductPromise(null)}
        />
      </Suspense>
    );
  }

  return (
    <div>
      {/* Search, Category and Sorting */}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <input
          type="text"
          placeholder="Search products..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border bg-white rounded-lg p-3"
        />

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="border bg-white rounded-lg p-3"
        >
          <option value="all">All Categories</option>

          {categories.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortOption)}
          className="border bg-white rounded-lg p-3"
        >
          <option value="default">Default Sorting</option>
          <option value="price-low">Price: Low to High</option>
          <option value="price-high">Price: High to Low</option>
          <option value="rating">Highest Rated</option>
        </select>
      </div>

      <p className="text-gray-600 mb-5">
        Showing {filteredProducts.length} products
      </p>

      {/* Product Grid */}

      {filteredProducts.length === 0 ? (
        <p className="text-center py-10">No products found.</p>
      ) : (
        <div
          className="grid grid-cols-1 sm:grid-cols-2
                        lg:grid-cols-3 xl:grid-cols-4 gap-6"
        >
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onClick={(id) => setSelectedProductPromise(getProductById(id))}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default ProductList;
