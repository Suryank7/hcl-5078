import type { Product } from "../types/product.types";
import { Star, Eye } from "lucide-react";

interface ProductCardProps {
  product: Product;
  onClick: (id: number) => void;
}

const ProductCard = ({ product, onClick }: ProductCardProps) => {
  return (
    <div
      onClick={() => onClick(product.id)}
      className="bg-white rounded-xl shadow-sm border
                 overflow-hidden hover:shadow-lg transition
                 cursor-pointer group"
    >
      <div className="h-52 bg-gray-50 flex items-center justify-center p-4">
        <img
          src={product.thumbnail}
          alt={product.title}
          className="h-full w-full object-contain
                     group-hover:scale-105 transition"
        />
      </div>

      <div className="p-4">
        <p className="text-xs text-gray-500 uppercase">{product.category}</p>

        <h3 className="font-semibold text-lg mt-2">{product.title}</h3>

        <p className="text-sm text-gray-500 mt-2 line-clamp-2">
          {product.description}
        </p>

        <div className="flex items-center gap-2 mt-3">
          <Star size={16} className="text-yellow-500 fill-yellow-500" />
          <span>{product.rating}</span>
          <span className="text-xs text-gray-400">
            ({product.stock} in stock)
          </span>
        </div>

        <div className="flex justify-between items-center mt-4">
          <span className="text-xl font-bold">${product.price}</span>

          <button
            type="button"
            className="flex items-center gap-2 bg-blue-600
                       text-white px-3 py-2 rounded-lg
                       hover:bg-blue-700"
          >
            <Eye size={16} />
            Details
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
