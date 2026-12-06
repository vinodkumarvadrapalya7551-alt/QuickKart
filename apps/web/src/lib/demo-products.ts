export type CatalogProduct = {
  sku: string;
  name: string;
  category: string;
  unit: string;
  priceRupees: number;
  mrpRupees: number;
  emoji: string;
  tags: string[];
};

export const demoProducts: CatalogProduct[] = [
  { sku: "FV-MANGO-001", name: "Farm Fresh Alphonso Mango", category: "Fruits & Vegetables", unit: "1 piece", priceRupees: 99, mrpRupees: 149, emoji: "🥭", tags: ["fresh"] },
  { sku: "FV-BANANA-001", name: "Premium Cavendish Bananas", category: "Fruits & Vegetables", unit: "500 g", priceRupees: 44, mrpRupees: 55, emoji: "🍌", tags: ["fresh"] },
  { sku: "DE-MILK-001", name: "Country Fresh Cow Milk", category: "Dairy & Eggs", unit: "1 L pouch", priceRupees: 68, mrpRupees: 72, emoji: "🥛", tags: ["dairy"] },
  { sku: "DE-EGGS-001", name: "Farm Eggs - 6 pieces", category: "Dairy & Eggs", unit: "6 pcs", priceRupees: 62, mrpRupees: 75, emoji: "🥚", tags: ["protein"] },
  { sku: "ST-RICE-001", name: "Classic Basmati Rice", category: "Staples", unit: "1 kg", priceRupees: 145, mrpRupees: 180, emoji: "🍚", tags: ["pantry"] },
  { sku: "SN-COOKIES-001", name: "Dark Chocolate Cookies", category: "Snacks", unit: "150 g", priceRupees: 79, mrpRupees: 99, emoji: "🍪", tags: ["snacks"] },
  { sku: "HN-PB-001", name: "High Protein Peanut Butter", category: "Health & Nutrition", unit: "350 g", priceRupees: 299, mrpRupees: 349, emoji: "🥜", tags: ["high-protein", "vegan"] },
  { sku: "HN-CHIA-001", name: "Organic Chia Seeds", category: "Health & Nutrition", unit: "250 g", priceRupees: 249, mrpRupees: 299, emoji: "🌱", tags: ["organic", "gluten-free"] },
];
