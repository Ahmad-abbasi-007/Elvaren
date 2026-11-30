# ELVAREN

ELVAREN is a luxury fashion storefront foundation built with Next.js App Router, TypeScript and Tailwind CSS. The current release is a frontend-only editorial homepage with sample catalog data and local shopping interactions; there is no checkout, account service or newsletter backend yet.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Use `npm run lint` and `npm run build` to validate changes.

## Storefront features

- Responsive editorial homepage for Men, Women and Kids
- Audience-specific collections: women's 1/2/3-piece tailoring, men's unstitched suits and kids' occasionwear
- Search, mobile navigation, saved items and shopping bag interactions
- Product sizes, prices, discounts and a shared audience filter powered by typed sample data
- Newsletter and account forms with clear preview-mode messaging
- User-supplied ELVAREN campaign artwork for the hero and Men, Women and Kids category cards
- Remote editorial photography optimized through `next/image`

## Project structure

- `src/app/` — App Router page, metadata and global design system
- `src/components/` — reusable storefront sections and interaction components
- `src/data/products.ts` — typed sample catalog
- `src/data/store-config.ts` — configurable store values such as the free-shipping threshold
- `src/lib/` — shared formatting utilities

The supplied ELVAREN artwork is used in the header and footer from `public/elvaren-logo.png`. Photography is sourced from Unsplash URLs and should be replaced or licensed for production use.
