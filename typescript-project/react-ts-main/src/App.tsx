import { Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";

import Header from "./components/Header";
import ProductList from "./components/ProductList";

import { getProducts } from "./services/product.service";

const productsPromise = getProducts();

function App() {
  return (
    <div className="min-h-screen bg-gray-100">
      <Header />

      <main className="max-w-7xl mx-auto px-6 py-8">
        <h2 className="text-3xl font-bold mb-2">Our Products</h2>

        <p className="text-gray-500 mb-8">Discover our latest collection.</p>

        <ErrorBoundary
          fallback={<p className="text-red-600">Failed to load products.</p>}
        >
          <Suspense
            fallback={<p className="text-center py-20">Loading products...</p>}
          >
            <ProductList productsPromise={productsPromise} />
          </Suspense>
        </ErrorBoundary>
      </main>
    </div>
  );
}

export default App;
