export type Audience = "Men" | "Women" | "Kids";
export type AudienceFilter = Audience | "All";
export type ProductCategory =
  | "Shalwar Kameez"
  | "1-Piece"
  | "2-Piece"
  | "3-Piece"
  | "4-Piece"
  | "Occasionwear";
export type ProductCollection = "Casual" | "Formal" | "Festive" | "Everyday" | "Eid Edit";

export type ProductImage = {
  src: string;
  alt: string;
};

export type ProductVariant = {
  id: string;
  sku: string;
  size: string;
  colour: string;
  stock: number;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  audience: Audience;
  category: ProductCategory;
  collection: ProductCollection;
  price: number;
  compareAtPrice?: number;
  description: string;
  images: ProductImage[];
  variants: ProductVariant[];
  badge?: string;
};

const image = (photoId: string, alt: string): ProductImage => ({
  src: `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=1200&q=85`,
  alt,
});

function makeVariants(
  slug: string,
  sizes: string[],
  colours: string[],
): ProductVariant[] {
  return sizes.flatMap((size, sizeIndex) =>
    colours.map((colour, colourIndex) => {
      const variantSlug = `${size}-${colour}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      return {
        id: `${slug}-${variantSlug}`,
        sku: `ELV-${slug.slice(0, 5).toUpperCase()}-${sizeIndex + 1}${colourIndex + 1}`,
        size,
        colour,
        stock: (sizeIndex + colourIndex) % 7 === 0 ? 0 : 3 + ((sizeIndex + colourIndex) % 5),
      };
    }),
  );
}

function product(
  details: Omit<Product, "id" | "variants"> & {
    sizes: string[];
    colours: string[];
  },
): Product {
  const { sizes, colours, ...rest } = details;
  return {
    ...rest,
    id: rest.slug,
    variants: makeVariants(rest.slug, sizes, colours),
  };
}

export const products: Product[] = [
  product({
    slug: "noor-cotton-shalwar-kameez",
    name: "Noor Cotton Shalwar Kameez",
    audience: "Men",
    category: "Shalwar Kameez",
    collection: "Everyday",
    price: 12900,
    description:
      "A breathable cotton set with a clean, considered silhouette. Finished with a classic band collar and understated detailing for effortless everyday wear.",
    images: [
      image("photo-1617137968427-85924c800a22", "Model wearing a refined dark menswear look"),
      image("photo-1594938298603-c8148c4dae35", "Tailored menswear in a soft studio setting"),
      image("photo-1598808503746-f34c53b9323e", "Close editorial view of a tailored outfit"),
    ],
    sizes: ["S", "M", "L", "XL", "XXL"],
    colours: ["Ivory", "Sand", "Midnight"],
    badge: "Bestseller",
  }),
  product({
    slug: "mehr-embroidered-formal-suit",
    name: "Mehr Embroidered Formal Suit",
    audience: "Women",
    category: "3-Piece",
    collection: "Formal",
    price: 28900,
    compareAtPrice: 32900,
    description:
      "A graceful three-piece ensemble in a fluid drape, brought to life with delicate embroidery and a tonal dupatta for celebratory evenings.",
    images: [
      image("photo-1539109136881-3be0616acf4b", "Model in an elegant occasionwear look"),
      image("photo-1529139574466-a303027c1d8b", "A modern formal fashion editorial"),
      image("photo-1509631179647-0177331693ae", "Softly lit eveningwear fashion portrait"),
    ],
    sizes: ["S", "M", "L", "XL"],
    colours: ["Champagne", "Rose", "Emerald"],
    badge: "Just arrived",
  }),
  product({
    slug: "gulnaar-lawn-3-piece",
    name: "Gulnaar Printed Lawn Suit",
    audience: "Women",
    category: "3-Piece",
    collection: "Casual",
    price: 14900,
    description:
      "Lightweight lawn, a botanical print and a coordinating dupatta make this an easy favourite for warm days and unhurried gatherings.",
    images: [
      image("photo-1594633312681-425c7b97ccd1", "Model wearing a light, relaxed outfit"),
      image("photo-1483985988355-763728e1935b", "Contemporary fashion editorial in natural light"),
      image("photo-1529139574466-a303027c1d8b", "A close fashion portrait with soft colours"),
    ],
    sizes: ["S", "M", "L", "XL"],
    colours: ["Ivory", "Sage", "Coral"],
  }),
  product({
    slug: "sherwani-eid-set",
    name: "Noor-e-Shab Sherwani Set",
    audience: "Men",
    category: "Occasionwear",
    collection: "Eid Edit",
    price: 42500,
    description:
      "A polished occasion set with a structured sherwani jacket and refined finishing. Designed for Eid celebrations and the moments worth dressing for.",
    images: [
      image("photo-1598808503746-f34c53b9323e", "Model wearing a dark formal outfit"),
      image("photo-1507679799987-c73779587ccf", "A classic menswear portrait"),
      image("photo-1594938298603-c8148c4dae35", "A tailored formal look in a studio"),
    ],
    sizes: ["S", "M", "L", "XL", "XXL"],
    colours: ["Black", "Ivory"],
    badge: "Limited",
  }),
  product({
    slug: "little-heeram-frock",
    name: "Little Heeram Occasion Frock",
    audience: "Kids",
    category: "1-Piece",
    collection: "Festive",
    price: 8900,
    description:
      "A special-occasion frock with a soft lining and thoughtful details, made for little ones to feel comfortable through every celebration.",
    images: [
      image("photo-1503919005314-30d93d07d823", "Children dressed for a family occasion"),
      image("photo-1519238263530-99bdd11df2ea", "A joyful children's fashion portrait"),
      image("photo-1503454537195-1dcabb73ffb9", "A child in a bright, playful outfit"),
    ],
    sizes: ["2Y", "4Y", "6Y", "8Y", "10Y"],
    colours: ["Blush", "Ivory", "Lilac"],
    badge: "New",
  }),
  product({
    slug: "sunehri-embroidered-4-piece",
    name: "Sunehri Embroidered Ensemble",
    audience: "Women",
    category: "4-Piece",
    collection: "Festive",
    price: 38900,
    description:
      "An occasion-ready four-piece set with intricate threadwork, a statement dupatta and considered finishing from neckline to hem.",
    images: [
      image("photo-1509631179647-0177331693ae", "Model in a sophisticated evening look"),
      image("photo-1539109136881-3be0616acf4b", "A full-length fashion editorial portrait"),
      image("photo-1594633312681-425c7b97ccd1", "An elegant look photographed in soft light"),
    ],
    sizes: ["S", "M", "L", "XL"],
    colours: ["Gold", "Teal", "Wine"],
    badge: "Bestseller",
  }),
  product({
    slug: "sahar-washed-linen-set",
    name: "Sahar Washed Linen Set",
    audience: "Men",
    category: "2-Piece",
    collection: "Casual",
    price: 17900,
    description:
      "Washed linen brings an easy texture to this two-piece shalwar kameez. A relaxed fit and subtle detail make it a natural choice for warm days.",
    images: [
      image("photo-1594938298603-c8148c4dae35", "A relaxed, tailored menswear look"),
      image("photo-1617137968427-85924c800a22", "An understated menswear editorial"),
      image("photo-1507679799987-c73779587ccf", "A modern look in warm studio light"),
    ],
    sizes: ["S", "M", "L", "XL", "XXL"],
    colours: ["Stone", "Olive", "White"],
    badge: "New",
  }),
  product({
    slug: "amal-everyday-kurta",
    name: "Amal Everyday Kurta",
    audience: "Women",
    category: "1-Piece",
    collection: "Everyday",
    price: 7900,
    description:
      "An easy-to-style kurta with a clean neckline and softly shaped hem. A versatile one-piece for weekday plans and relaxed weekends.",
    images: [
      image("photo-1483985988355-763728e1935b", "Model wearing a contemporary everyday look"),
      image("photo-1594633312681-425c7b97ccd1", "A simple, graceful fashion portrait"),
      image("photo-1539109136881-3be0616acf4b", "A modern silhouette in soft studio light"),
    ],
    sizes: ["XS", "S", "M", "L", "XL"],
    colours: ["Black", "Ivory", "Sage"],
  }),
  product({
    slug: "little-sultan-kurta-set",
    name: "Little Sultan Kurta Set",
    audience: "Kids",
    category: "2-Piece",
    collection: "Eid Edit",
    price: 9900,
    description:
      "A smart kurta and trouser set for little gentlemen, tailored for comfort with a neat finish that feels special without feeling fussy.",
    images: [
      image("photo-1519238263530-99bdd11df2ea", "Children dressed in polished occasionwear"),
      image("photo-1503919005314-30d93d07d823", "Children in a relaxed family portrait"),
      image("photo-1503454537195-1dcabb73ffb9", "A child wearing a cheerful outfit"),
    ],
    sizes: ["2Y", "4Y", "6Y", "8Y", "10Y", "12Y"],
    colours: ["Ivory", "Navy", "Olive"],
  }),
  product({
    slug: "aab-e-gul-printed-suit",
    name: "Aab-e-Gul Printed Suit",
    audience: "Women",
    category: "2-Piece",
    collection: "Casual",
    price: 11900,
    description:
      "A light two-piece suit with a fine all-over print and a relaxed, flattering shape. Easy to dress up with a favourite shawl or wear simply.",
    images: [
      image("photo-1529139574466-a303027c1d8b", "Model in a vivid, contemporary outfit"),
      image("photo-1509631179647-0177331693ae", "A polished fashion portrait"),
      image("photo-1483985988355-763728e1935b", "A relaxed fashion look in daylight"),
    ],
    sizes: ["S", "M", "L", "XL"],
    colours: ["Blue", "Rose", "Ivory"],
  }),
  product({
    slug: "regent-classic-shalwar-kameez",
    name: "Regent Classic Shalwar Kameez",
    audience: "Men",
    category: "2-Piece",
    collection: "Formal",
    price: 21900,
    description:
      "A crisp two-piece set with a tailored shoulder, clean placket and refined button detail. An enduring formal option for dinners and gatherings.",
    images: [
      image("photo-1507679799987-c73779587ccf", "Model in a refined formal menswear look"),
      image("photo-1617137968427-85924c800a22", "A classic tailored menswear editorial"),
      image("photo-1598808503746-f34c53b9323e", "A formal silhouette in a studio setting"),
    ],
    sizes: ["S", "M", "L", "XL", "XXL"],
    colours: ["Black", "Ivory", "Midnight"],
  }),
  product({
    slug: "gul-bano-girls-3-piece",
    name: "Gul Bano Girls' 3-Piece",
    audience: "Kids",
    category: "3-Piece",
    collection: "Festive",
    price: 13900,
    description:
      "A festive girls' set with a soft kameez, comfortable trouser and lightweight dupatta. Made for family celebrations and keepsake photographs.",
    images: [
      image("photo-1503919005314-30d93d07d823", "Children in a warm family fashion portrait"),
      image("photo-1519238263530-99bdd11df2ea", "A child dressed for a special occasion"),
      image("photo-1503454537195-1dcabb73ffb9", "A cheerful children's editorial image"),
    ],
    sizes: ["2Y", "4Y", "6Y", "8Y", "10Y"],
    colours: ["Rose", "Teal", "Ivory"],
  }),
  product({
    slug: "gulzar-cotton-shalwar-kameez",
    name: "Gulzar Cotton Shalwar Kameez",
    audience: "Men",
    category: "Shalwar Kameez",
    collection: "Eid Edit",
    price: 15900,
    description:
      "Soft cotton and subtle tonal accents give this traditional set a fresh, polished finish. Designed to move comfortably from prayer to family visits.",
    images: [
      image("photo-1598808503746-f34c53b9323e", "An elegant menswear look in a studio"),
      image("photo-1594938298603-c8148c4dae35", "A close view of contemporary tailoring"),
      image("photo-1507679799987-c73779587ccf", "A timeless formal menswear portrait"),
    ],
    sizes: ["S", "M", "L", "XL", "XXL"],
    colours: ["White", "Sand", "Blue"],
  }),
  product({
    slug: "noor-jahan-formal-3-piece",
    name: "Noor Jahan Formal Suit",
    audience: "Women",
    category: "3-Piece",
    collection: "Eid Edit",
    price: 31900,
    description:
      "A luminous formal three-piece with graceful detailing and a beautifully balanced silhouette, created for the celebrations that call for something memorable.",
    images: [
      image("photo-1539109136881-3be0616acf4b", "A model in an elegant formal fashion look"),
      image("photo-1509631179647-0177331693ae", "A softly illuminated eveningwear portrait"),
      image("photo-1529139574466-a303027c1d8b", "An editorial portrait in formal attire"),
    ],
    sizes: ["S", "M", "L", "XL"],
    colours: ["Champagne", "Black", "Wine"],
    badge: "Limited",
  }),
  product({
    slug: "little-mehrban-boys-set",
    name: "Little Mehrban Boys' Set",
    audience: "Kids",
    category: "3-Piece",
    collection: "Formal",
    price: 16900,
    description:
      "A coordinated waistcoat, kurta and trouser set with comfortable movement and a neat finish for little ones at family occasions.",
    images: [
      image("photo-1519238263530-99bdd11df2ea", "Children in smart family occasionwear"),
      image("photo-1503919005314-30d93d07d823", "A cheerful group of children outdoors"),
      image("photo-1503454537195-1dcabb73ffb9", "A child in a bright, comfortable outfit"),
    ],
    sizes: ["2Y", "4Y", "6Y", "8Y", "10Y", "12Y"],
    colours: ["Navy", "Ivory", "Black"],
    badge: "New",
  }),
  product({
    slug: "maira-embroidered-2-piece",
    name: "Maira Embroidered 2-Piece",
    audience: "Women",
    category: "2-Piece",
    collection: "Formal",
    price: 22900,
    description:
      "An embroidered shirt and trouser pairing that brings quiet detail to a modern silhouette. Wear it as is or finish with a statement accessory.",
    images: [
      image("photo-1594633312681-425c7b97ccd1", "A graceful model portrait in contemporary clothing"),
      image("photo-1529139574466-a303027c1d8b", "A fashion editorial in warm tones"),
      image("photo-1483985988355-763728e1935b", "An elegant outfit captured in daylight"),
    ],
    sizes: ["S", "M", "L", "XL"],
    colours: ["Sage", "Black", "Rose"],
  }),
  product({
    slug: "little-gul-posh-frock",
    name: "Little Gul Posh Frock",
    audience: "Kids",
    category: "Occasionwear",
    collection: "Eid Edit",
    price: 10900,
    description:
      "A twirl-ready occasion frock with a soft hand-feel and a comfortable lining, thoughtfully finished for a full day of celebration.",
    images: [
      image("photo-1503454537195-1dcabb73ffb9", "A child in a playful occasion-ready look"),
      image("photo-1519238263530-99bdd11df2ea", "Children celebrating in a family portrait"),
      image("photo-1503919005314-30d93d07d823", "A happy group of children in natural light"),
    ],
    sizes: ["2Y", "4Y", "6Y", "8Y", "10Y"],
    colours: ["Lilac", "Blush", "Gold"],
  }),
];

export function getProductBySlug(slug: string) {
  return products.find((item) => item.slug === slug);
}

export function getAvailableVariants(product: Product) {
  return product.variants.filter((variant) => variant.stock > 0);
}

export function getProductSizes(product: Product) {
  return [...new Set(product.variants.map((variant) => variant.size))];
}

export function getProductColours(product: Product) {
  return [...new Set(product.variants.map((variant) => variant.colour))];
}

export function getProductImage(product: Product) {
  return product.images[0];
}
