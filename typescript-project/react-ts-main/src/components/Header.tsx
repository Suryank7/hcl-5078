import { ShoppingBag } from "lucide-react";

const Header = () => {
  return (
    <header className="bg-white shadow-sm sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
        
        <div className="flex items-center gap-2">
          <ShoppingBag className="text-blue-600" size={28} />

          <h1 className="text-2xl font-bold text-gray-800">
            Shop<span className="text-blue-600">Now</span>
          </h1>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-gray-600">
          <a href="/" className="hover:text-blue-600 transition">
            Home
          </a>

          <a href="#products" className="hover:text-blue-600 transition">
            Products
          </a>

          <span className="text-sm font-medium">React + TypeScript Store</span>
        </nav>
      </div>
    </header>
  );
};

export default Header;
