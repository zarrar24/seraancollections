export type Category = "Men" | "Women" | "Unisex";
export type ScentFamily = "Woody" | "Fresh" | "Floral" | "Amber" | "Aromatic" | "Aquatic" | "Fruity";
export type Daypart = "Day" | "Night";
export type Occasion = "Office" | "Everyday" | "Date" | "Events" | "Formal";
export type Season = "Spring" | "Summer" | "Autumn" | "Winter";

export type Product = {
  name: string;
  slug: string;
  category: Category;
  price40: number;
  price50: number;
  image: string;
  description: string;
  bestSeller?: boolean;
  family: ScentFamily;
  character: string;
  topNotes: string[];
  heartNotes: string[];
  baseNotes: string[];
  longevity: string;
  projection: string;
  seasons: Season[];
  occasions: Occasion[];
  dayparts: Daypart[];
  bestFor: string;
  intensity: 1 | 2 | 3 | 4 | 5;
  quizStyles: Array<"Fresh" | "Sweet" | "Woody" | "Floral" | "Bold" | "Clean">;
};

export const products: Product[] = [
  {
    name: "Atish", slug: "atish", category: "Men", price40: 2190, price50: 2780, image: "/products/atish.webp",
    description: "A bold, long-lasting fragrance crafted for those who leave a lasting impression.", bestSeller: true,
    family: "Woody", character: "Smoky woods · spice · amber", topNotes: ["Bergamot", "Black Pepper"], heartNotes: ["Lavender", "Cedar"], baseNotes: ["Amber", "Musk", "Vetiver"],
    longevity: "7–9 hours", projection: "Strong", seasons: ["Autumn", "Winter"], occasions: ["Date", "Events", "Formal"], dayparts: ["Night"], bestFor: "Evening confidence and statement dressing", intensity: 5, quizStyles: ["Woody", "Bold"],
  },
  {
    name: "Zaheen", slug: "zaheen", category: "Men", price40: 2140, price50: 2690, image: "/products/zaheen.webp",
    description: "A rich expression of elegance and confidence with a refined character that lasts.", bestSeller: true,
    family: "Aromatic", character: "Citrus · aromatic spice · warm woods", topNotes: ["Citrus", "Cardamom"], heartNotes: ["Lavender", "Sage"], baseNotes: ["Amber", "Dry Woods", "Musk"],
    longevity: "6–8 hours", projection: "Moderate to strong", seasons: ["Spring", "Autumn", "Winter"], occasions: ["Office", "Formal", "Events"], dayparts: ["Day", "Night"], bestFor: "Polished office wear and formal evenings", intensity: 4, quizStyles: ["Fresh", "Woody", "Clean"],
  },
  {
    name: "Ciro", slug: "ciro", category: "Men", price40: 2040, price50: 2550, image: "/products/ciro.webp",
    description: "Fresh and sophisticated with a smooth finish, made for effortless everyday elegance.",
    family: "Fresh", character: "Bright citrus · marine air · clean woods", topNotes: ["Lemon", "Bergamot"], heartNotes: ["Marine Accord", "Aromatic Herbs"], baseNotes: ["Cedar", "White Musk"],
    longevity: "5–7 hours", projection: "Moderate", seasons: ["Spring", "Summer"], occasions: ["Office", "Everyday"], dayparts: ["Day"], bestFor: "Warm-weather days and clean everyday style", intensity: 3, quizStyles: ["Fresh", "Clean"],
  },
  {
    name: "Vibe", slug: "vibe", category: "Men", price40: 1990, price50: 2500, image: "/products/vibe.webp",
    description: "A modern, energetic fragrance that keeps your presence fresh and confident.", bestSeller: true,
    family: "Fresh", character: "Crisp fruit · aromatic freshness · woods", topNotes: ["Bergamot", "Green Apple"], heartNotes: ["Geranium", "Aromatic Notes"], baseNotes: ["Amber Woods", "Musk"],
    longevity: "6–8 hours", projection: "Moderate", seasons: ["Spring", "Summer", "Autumn"], occasions: ["Everyday", "Office", "Date"], dayparts: ["Day", "Night"], bestFor: "Daily wear with a youthful, energetic edge", intensity: 3, quizStyles: ["Fresh", "Clean"],
  },
  {
    name: "Nova", slug: "nova", category: "Men", price40: 1890, price50: 2390, image: "/products/nova.webp",
    description: "A timeless blend of charm and sophistication for those who appreciate quiet luxury.",
    family: "Woody", character: "Citrus · herbs · smooth cedar", topNotes: ["Mandarin", "Bergamot"], heartNotes: ["Aromatic Herbs", "Soft Spice"], baseNotes: ["Cedar", "Musk", "Amber"],
    longevity: "5–7 hours", projection: "Moderate", seasons: ["Spring", "Autumn"], occasions: ["Office", "Everyday", "Formal"], dayparts: ["Day", "Night"], bestFor: "Understated elegance and versatile dressing", intensity: 3, quizStyles: ["Woody", "Clean"],
  },
  {
    name: "Bloom", slug: "bloom", category: "Women", price40: 1890, price50: 2350, image: "/products/bloom.webp",
    description: "A delicate floral fragrance that captures the beauty and freshness of flowers in bloom.", bestSeller: true,
    family: "Floral", character: "Luminous fruit · soft petals · clean musk", topNotes: ["Pear", "Citrus Blossom"], heartNotes: ["Rose", "Jasmine"], baseNotes: ["White Musk", "Sandalwood"],
    longevity: "6–8 hours", projection: "Moderate", seasons: ["Spring", "Summer"], occasions: ["Everyday", "Date", "Events"], dayparts: ["Day", "Night"], bestFor: "Softly elegant days, brunches and celebrations", intensity: 3, quizStyles: ["Floral", "Fresh"],
  },
  {
    name: "Blush", slug: "blush", category: "Women", price40: 1990, price50: 2500, image: "/products/blush.webp",
    description: "Soft, romantic and graceful, with a feminine character made for memorable moments.",
    family: "Fruity", character: "Juicy berries · rose petals · soft vanilla", topNotes: ["Red Berries", "Bergamot"], heartNotes: ["Peony", "Rose"], baseNotes: ["Vanilla", "Musk"],
    longevity: "6–8 hours", projection: "Moderate", seasons: ["Spring", "Autumn"], occasions: ["Date", "Events", "Everyday"], dayparts: ["Day", "Night"], bestFor: "Romantic occasions and graceful everyday wear", intensity: 3, quizStyles: ["Sweet", "Floral"],
  },
  {
    name: "Rooh", slug: "rooh", category: "Women", price40: 1890, price50: 2350, image: "/products/rooh.webp",
    description: "A captivating fragrance with elegance and depth, created to leave a beautiful impression.",
    family: "Amber", character: "Saffron glow · rich florals · warm amber", topNotes: ["Saffron", "Citrus"], heartNotes: ["Rose", "Jasmine"], baseNotes: ["Amber", "Woods", "Musk"],
    longevity: "7–9 hours", projection: "Strong", seasons: ["Autumn", "Winter"], occasions: ["Date", "Events", "Formal"], dayparts: ["Night"], bestFor: "Evening glamour and a warm, memorable trail", intensity: 4, quizStyles: ["Sweet", "Floral", "Bold"],
  },
  {
    name: "Jannat", slug: "jannat", category: "Women", price40: 1690, price50: 2140, image: "/products/jannat.webp",
    description: "A luxurious blend of floral and oriental notes inspired by timeless beauty.",
    family: "Floral", character: "Pear · white florals · creamy woods", topNotes: ["Mandarin", "Pear"], heartNotes: ["White Florals", "Jasmine"], baseNotes: ["Vanilla", "Sandalwood", "Amber"],
    longevity: "6–8 hours", projection: "Moderate", seasons: ["Spring", "Autumn", "Winter"], occasions: ["Everyday", "Date", "Formal"], dayparts: ["Day", "Night"], bestFor: "Graceful everyday wear with a soft oriental finish", intensity: 3, quizStyles: ["Sweet", "Floral"],
  },
  {
    name: "Wish", slug: "wish", category: "Unisex", price40: 1790, price50: 2270, image: "/products/wish.webp",
    description: "Light, refreshing and elegant—a bright fragrance for effortless everyday confidence.",
    family: "Fresh", character: "Sparkling citrus · tea · clean musk", topNotes: ["Lemon", "Bergamot"], heartNotes: ["Tea", "Neroli"], baseNotes: ["White Musk", "Cedar"],
    longevity: "5–7 hours", projection: "Soft to moderate", seasons: ["Spring", "Summer"], occasions: ["Office", "Everyday"], dayparts: ["Day"], bestFor: "Minimal, clean style and easy daytime wear", intensity: 2, quizStyles: ["Fresh", "Clean"],
  },
  {
    name: "Victor", slug: "victor", category: "Unisex", price40: 2050, price50: 2570, image: "/products/victor.webp",
    description: "Power and confidence in a distinctive fragrance shaped by elegance and strength.", bestSeller: true,
    family: "Woody", character: "Grapefruit · spice · amber woods", topNotes: ["Grapefruit", "Pink Pepper"], heartNotes: ["Cedar", "Warm Spice"], baseNotes: ["Amber", "Musk", "Vetiver"],
    longevity: "7–9 hours", projection: "Strong", seasons: ["Autumn", "Winter"], occasions: ["Date", "Events", "Formal"], dayparts: ["Night"], bestFor: "Statement evenings and confident formal wear", intensity: 5, quizStyles: ["Woody", "Bold"],
  },
  {
    name: "Atlantis", slug: "atlantis", category: "Unisex", price40: 2020, price50: 2530, image: "/products/atlantis.webp",
    description: "A refined composition of mystery, timeless confidence and rich golden detail.",
    family: "Aquatic", character: "Sea air · aromatic herbs · amber woods", topNotes: ["Sea Breeze", "Citrus"], heartNotes: ["Aromatic Herbs", "Mineral Accord"], baseNotes: ["Driftwood", "Amber", "Musk"],
    longevity: "6–8 hours", projection: "Moderate", seasons: ["Spring", "Summer", "Autumn"], occasions: ["Everyday", "Date", "Events"], dayparts: ["Day", "Night"], bestFor: "Versatile freshness with a mysterious evening edge", intensity: 3, quizStyles: ["Fresh", "Woody", "Clean"],
  },
];

export const productByName = new Map(products.map((product) => [product.name, product]));
export const productBySlug = new Map(products.map((product) => [product.slug, product]));
export const money = (value: number) => `Rs. ${value.toLocaleString("en-PK")}`;
