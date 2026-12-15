import { use } from "react";

import type { ProductDetails as ProductDetailsType } from "../types/product.types";

import { ArrowLeft, Star, ShoppingCart } from "lucide-react";

interface ProductDetailsProps {
  productPromise: Promise<ProductDetailsType>;
  onBack: () => void;
}

const ProductDetails = ({ productPromise, onBack }: ProductDetailsProps) => {
  const product = use(productPromise);

  return (
    <div className="space-y-8">
      {/* Back Button */}
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-blue-600
                   hover:text-blue-800"
      >
        <ArrowLeft size={18} />
        Back to Products
      </button>

      {/* Product Information */}

      <div
        className="grid grid-cols-1 md:grid-cols-2 gap-8
                      bg-white rounded-xl shadow-sm p-6"
      >
        {/* Product Image */}
        <div className="bg-gray-50 rounded-xl p-6">
          <img
            src={product.thumbnail}
            alt={product.title}
            className="w-full h-80 object-contain"
          />
        </div>

        {/* Product Details */}
        <div className="space-y-4">
          <p className="text-sm uppercase text-blue-600">{product.category}</p>

          <h1 className="text-3xl font-bold">{product.title}</h1>

          <p className="text-gray-600">{product.description}</p>

          <div className="flex items-center gap-2">
            <Star className="text-yellow-500 fill-yellow-500" />
            <span>{product.rating} / 5</span>
          </div>

          <p className="text-3xl font-bold text-blue-600">${product.price}</p>

          <p>
            <strong>Brand:</strong> {product.brand || "N/A"}
          </p>

          <p>
            <strong>Stock:</strong> {product.stock}
          </p>

          <p>
            <strong>Discount:</strong> {product.discountPercentage}%
          </p>

          <button
            className="flex items-center gap-2 bg-blue-600
                       text-white px-6 py-3 rounded-lg
                       hover:bg-blue-700"
          >
            <ShoppingCart size={20} />
            Add to Cart
          </button>
        </div>
      </div>

      {/* Customer Reviews */}

      <section className="bg-white rounded-xl shadow-sm p-6">
        <h2 className="text-2xl font-bold mb-6">
          Customer Reviews ({product.reviews.length})
        </h2>

        {product.reviews.length === 0 ? (
          <p className="text-gray-500">No reviews available.</p>
        ) : (
          <div className="space-y-5">
            {product.reviews.map((review, index) => (
              <div
                key={`${review.reviewerEmail}-${index}`}
                className="border-b pb-5 last:border-0"
              >
                <div className="flex justify-between items-center">
                  <h3 className="font-semibold">{review.reviewerName}</h3>

                  <div className="flex items-center gap-1">
                    <Star
                      size={16}
                      className="text-yellow-500 fill-yellow-500"
                    />
                    {review.rating}/5
                  </div>
                </div>

                <p className="text-gray-600 mt-2">{review.comment}</p>

                <p className="text-xs text-gray-400 mt-2">
                  {new Date(review.date).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default ProductDetails;
