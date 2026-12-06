import dotenv from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

dotenv.config({ path: ".env.local" });
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required to seed the catalog");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const catalog = [
  { slug: "fruits-vegetables", name: "Fruits & Vegetables", products: [
    { sku: "FV-MANGO-001", name: "Farm Fresh Alphonso Mango", unit: "1 piece", price: 99, mrp: 149, stock: 18, tags: ["fresh"] },
    { sku: "FV-BANANA-001", name: "Premium Cavendish Bananas", unit: "500 g", price: 44, mrp: 55, stock: 31, tags: ["fresh"] },
  ] },
  { slug: "dairy-eggs", name: "Dairy & Eggs", products: [
    { sku: "DE-MILK-001", name: "Country Fresh Cow Milk", unit: "1 L pouch", price: 68, mrp: 72, stock: 25, tags: ["dairy"] },
    { sku: "DE-EGGS-001", name: "Farm Eggs - 6 pieces", unit: "6 pcs", price: 62, mrp: 75, stock: 20, tags: ["protein"] },
  ] },
  { slug: "staples", name: "Staples", products: [
    { sku: "ST-RICE-001", name: "Classic Basmati Rice", unit: "1 kg", price: 145, mrp: 180, stock: 16, tags: ["pantry"] },
    { sku: "ST-ATTA-001", name: "Whole Wheat Atta", unit: "5 kg", price: 255, mrp: 285, stock: 12, tags: ["pantry"] },
  ] },
  { slug: "snacks", name: "Snacks", products: [
    { sku: "SN-CHIPS-001", name: "Masala Potato Chips", unit: "52 g", price: 49, mrp: 60, stock: 40, tags: ["snacks"] },
    { sku: "SN-COOKIES-001", name: "Dark Chocolate Cookies", unit: "150 g", price: 79, mrp: 99, stock: 24, tags: ["snacks"] },
  ] },
  { slug: "health-nutrition", name: "Health & Nutrition", products: [
    { sku: "HN-PB-001", name: "High Protein Peanut Butter", unit: "350 g", price: 299, mrp: 349, stock: 11, tags: ["high-protein", "vegan"] },
    { sku: "HN-CHIA-001", name: "Organic Chia Seeds", unit: "250 g", price: 249, mrp: 299, stock: 19, tags: ["organic", "gluten-free"] },
  ] },
];

async function main() {
  for (const categoryData of catalog) {
    const category = await prisma.category.upsert({
      where: { slug: categoryData.slug },
      update: { name: categoryData.name },
      create: { slug: categoryData.slug, name: categoryData.name },
    });

    for (const item of categoryData.products) {
      await prisma.product.upsert({
        where: { sku: item.sku },
        update: {
          name: item.name,
          unit: item.unit,
          pricePaise: item.price * 100,
          mrpPaise: item.mrp * 100,
          stock: item.stock,
          tags: item.tags,
          categoryId: category.id,
        },
        create: {
          sku: item.sku,
          name: item.name,
          unit: item.unit,
          stock: item.stock,
          tags: item.tags,
          pricePaise: item.price * 100,
          mrpPaise: item.mrp * 100,
          categoryId: category.id,
        },
      });
    }
  }

  await prisma.coupon.upsert({
    where: { code: "QUICK10" },
    update: {},
    create: {
      code: "QUICK10",
      discountBps: 1000,
      maxDiscountPaise: 10000,
      minimumPaise: 0,
    },
  });
}

main()
  .catch((error: unknown) => {
    console.error("Database seed failed", error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
