import type { ProductResponse, ProductDetails } from "../types/product.types";

const API_URL = "https://dummyjson.com";

export const getProducts = async (): Promise<ProductResponse> => {
  const response = await fetch(`${API_URL}/products`);

  if (!response.ok) {
    throw new Error("Failed to fetch products");
  }
  const data: ProductResponse = await response.json();
  console.log("API Response:", data);
  return data;
};

export const getProductById = async (id: number): Promise<ProductDetails> => {
  const response = await fetch(`${API_URL}/products/${id}`);

  if (!response.ok) {
    throw new Error("Failed to fetch product details");
  }

  return response.json();
};
