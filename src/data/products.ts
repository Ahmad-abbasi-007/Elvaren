export type Audience = "Men" | "Women" | "Kids";
export type AudienceFilter = Audience | "All";
export type ProductCategory =
  | "1-Piece"
  | "2-Piece"
  | "3-Piece"
  | "Unstitched suits"
  | "Occasionwear";

export type Product = {
  id: string;
  name: string;
  audience: Audience;
  category: ProductCategory;
  price: number;
  compareAtPrice?: number;
  image: string;
  badge?: string;
  sizes: string[];
};

export const products: Product[] = [
  {
    id: "men-01",
    name: "The Armitage Wool Suit",
    audience: "Men",
    category: "Unstitched suits",
    price: 895,
    image:
      "https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=1000&q=85",
    badge: "Bestseller",
    sizes: ["46", "48", "50", "52", "54"],
  },
  {
    id: "women-01",
    name: "The Madeleine Blazer",
    audience: "Women",
    category: "1-Piece",
    price: 520,
    compareAtPrice: 650,
    image:
      "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=1000&q=85",
    badge: "−20%",
    sizes: ["XS", "S", "M", "L", "XL"],
  },
  {
    id: "men-02",
    name: "The Savile Row Wool Cloth",
    audience: "Men",
    category: "Unstitched suits",
    price: 1240,
    image:
      "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1000&q=85",
    sizes: ["46", "48", "50", "52", "54"],
  },
  {
    id: "women-02",
    name: "The Celeste Evening Suit",
    audience: "Women",
    category: "2-Piece",
    price: 780,
    image:
      "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=1000&q=85",
    badge: "New",
    sizes: ["XS", "S", "M", "L"],
  },
  {
    id: "kids-01",
    name: "The Little Heirloom Set",
    audience: "Kids",
    category: "Occasionwear",
    price: 345,
    image:
      "https://images.unsplash.com/photo-1503919005314-30d93d07d823?auto=format&fit=crop&w=1000&q=85",
    sizes: ["2Y", "4Y", "6Y", "8Y", "10Y"],
  },
  {
    id: "men-03",
    name: "The Montclair Formal Suit",
    audience: "Men",
    category: "Unstitched suits",
    price: 1580,
    image:
      "https://images.unsplash.com/photo-1598808503746-f34c53b9323e?auto=format&fit=crop&w=1000&q=85",
    badge: "Limited",
    sizes: ["46", "48", "50", "52"],
  },
  {
    id: "women-03",
    name: "The Noémie Tailored Set",
    audience: "Women",
    category: "1-Piece",
    price: 690,
    image:
      "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=1000&q=85",
    sizes: ["XS", "S", "M", "L", "XL"],
  },
  {
    id: "kids-02",
    name: "The Young Gentleman Suit",
    audience: "Kids",
    category: "Occasionwear",
    price: 420,
    image:
      "https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=1000&q=85",
    badge: "New",
    sizes: ["2Y", "4Y", "6Y", "8Y", "10Y"],
  },
  {
    id: "men-04",
    name: "The Regent Evening Suit",
    audience: "Men",
    category: "Unstitched suits",
    price: 1080,
    image:
      "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=85",
    sizes: ["46", "48", "50", "52", "54"],
  },
  {
    id: "men-05",
    name: "The Windsor Linen Suit",
    audience: "Men",
    category: "Unstitched suits",
    price: 760,
    image:
      "https://images.unsplash.com/photo-1598808503746-f34c53b9323e?auto=format&fit=crop&w=1000&q=85",
    badge: "New",
    sizes: ["46", "48", "50", "52"],
  },
  {
    id: "women-04",
    name: "The Élodie Occasion Suit",
    audience: "Women",
    category: "2-Piece",
    price: 840,
    image:
      "https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1000&q=85",
    sizes: ["XS", "S", "M", "L", "XL"],
  },
  {
    id: "women-05",
    name: "The Valentina Tailored Blazer",
    audience: "Women",
    category: "1-Piece",
    price: 610,
    image:
      "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1000&q=85",
    badge: "Just arrived",
    sizes: ["XS", "S", "M", "L"],
  },
  {
    id: "kids-03",
    name: "The Heirloom Occasion Set",
    audience: "Kids",
    category: "Occasionwear",
    price: 365,
    image:
      "https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=1000&q=85",
    sizes: ["2Y", "4Y", "6Y", "8Y", "10Y"],
  },
  {
    id: "kids-04",
    name: "The Bluebell Occasion Set",
    audience: "Kids",
    category: "Occasionwear",
    price: 395,
    image:
      "https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?auto=format&fit=crop&w=1000&q=85",
    badge: "New",
    sizes: ["2Y", "4Y", "6Y", "8Y"],
  },
  {
    id: "kids-05",
    name: "The Sunday Best Suit",
    audience: "Kids",
    category: "Occasionwear",
    price: 485,
    image:
      "https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=1000&q=85",
    sizes: ["4Y", "6Y", "8Y", "10Y", "12Y"],
  },
];
