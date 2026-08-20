export type Category = "Men" | "Women" | "Unisex";

export type Product = {
  name: string;
  category: Category;
  price40: number;
  price50: number;
  image: string;
  description: string;
  bestSeller?: boolean;
};

export const products: Product[] = [
  { name: "Atish", category: "Men", price40: 2090, price50: 2780, image: "/products/atish.webp", description: "A bold, long-lasting fragrance crafted for those who leave a lasting impression.", bestSeller: true },
  { name: "Zaheen", category: "Men", price40: 1980, price50: 2690, image: "/products/zaheen.webp", description: "A rich expression of elegance and confidence with a refined character that lasts.", bestSeller: true },
  { name: "Ciro", category: "Men", price40: 1860, price50: 2550, image: "/products/ciro.webp", description: "Fresh and sophisticated with a smooth finish, made for effortless everyday elegance." },
  { name: "Vibe", category: "Men", price40: 1870, price50: 2500, image: "/products/vibe.webp", description: "A modern, energetic fragrance that keeps your presence fresh and confident.", bestSeller: true },
  { name: "Nova", category: "Men", price40: 1800, price50: 2390, image: "/products/nova.webp", description: "A timeless blend of charm and sophistication for those who appreciate quiet luxury." },
  { name: "Bloom", category: "Women", price40: 1870, price50: 2350, image: "/products/bloom.webp", description: "A delicate floral fragrance that captures the beauty and freshness of flowers in bloom.", bestSeller: true },
  { name: "Blush", category: "Women", price40: 1890, price50: 2500, image: "/products/blush.webp", description: "Soft, romantic and graceful, with a feminine character made for memorable moments." },
  { name: "Rooh", category: "Women", price40: 1870, price50: 2350, image: "/products/rooh.webp", description: "A captivating fragrance with elegance and depth, created to leave a beautiful impression." },
  { name: "Jannat", category: "Women", price40: 1650, price50: 2140, image: "/products/jannat.webp", description: "A luxurious blend of floral and oriental notes inspired by timeless beauty." },
  { name: "Wish", category: "Unisex", price40: 1700, price50: 2270, image: "/products/wish.webp", description: "Light, refreshing and elegant—a bright fragrance for effortless everyday confidence." },
  { name: "Victor", category: "Unisex", price40: 1890, price50: 2570, image: "/products/victor.webp", description: "Power and confidence in a distinctive fragrance shaped by elegance and strength.", bestSeller: true },
  { name: "Atlantis", category: "Unisex", price40: 1850, price50: 2530, image: "/products/atlantis.webp", description: "A refined composition of mystery, timeless confidence and rich golden detail." },
];

export const productByName = new Map(products.map((product) => [product.name, product]));

export const money = (value: number) => `Rs. ${value.toLocaleString("en-PK")}`;
