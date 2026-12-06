-- Seed the demo catalog, the QUICK10 coupon and one demo account per role.

INSERT INTO "Category" ("id","slug","name") VALUES (gen_random_uuid(), 'fruits-vegetables', 'Fruits & Vegetables') ON CONFLICT ("slug") DO NOTHING;
INSERT INTO "Product" ("id","sku","name","unit","pricePaise","mrpPaise","stock","tags","categoryId","updatedAt")
  SELECT gen_random_uuid(), 'FV-MANGO-001', 'Farm Fresh Alphonso Mango', '1 piece', 9900, 14900, 18, ARRAY['fresh']::TEXT[], "id", CURRENT_TIMESTAMP FROM "Category" WHERE "slug" = 'fruits-vegetables'
  ON CONFLICT ("sku") DO NOTHING;
INSERT INTO "Product" ("id","sku","name","unit","pricePaise","mrpPaise","stock","tags","categoryId","updatedAt")
  SELECT gen_random_uuid(), 'FV-BANANA-001', 'Premium Cavendish Bananas', '500 g', 4400, 5500, 31, ARRAY['fresh']::TEXT[], "id", CURRENT_TIMESTAMP FROM "Category" WHERE "slug" = 'fruits-vegetables'
  ON CONFLICT ("sku") DO NOTHING;
INSERT INTO "Category" ("id","slug","name") VALUES (gen_random_uuid(), 'dairy-eggs', 'Dairy & Eggs') ON CONFLICT ("slug") DO NOTHING;
INSERT INTO "Product" ("id","sku","name","unit","pricePaise","mrpPaise","stock","tags","categoryId","updatedAt")
  SELECT gen_random_uuid(), 'DE-MILK-001', 'Country Fresh Cow Milk', '1 L pouch', 6800, 7200, 25, ARRAY['dairy']::TEXT[], "id", CURRENT_TIMESTAMP FROM "Category" WHERE "slug" = 'dairy-eggs'
  ON CONFLICT ("sku") DO NOTHING;
INSERT INTO "Product" ("id","sku","name","unit","pricePaise","mrpPaise","stock","tags","categoryId","updatedAt")
  SELECT gen_random_uuid(), 'DE-EGGS-001', 'Farm Eggs - 6 pieces', '6 pcs', 6200, 7500, 20, ARRAY['protein']::TEXT[], "id", CURRENT_TIMESTAMP FROM "Category" WHERE "slug" = 'dairy-eggs'
  ON CONFLICT ("sku") DO NOTHING;
INSERT INTO "Category" ("id","slug","name") VALUES (gen_random_uuid(), 'staples', 'Staples') ON CONFLICT ("slug") DO NOTHING;
INSERT INTO "Product" ("id","sku","name","unit","pricePaise","mrpPaise","stock","tags","categoryId","updatedAt")
  SELECT gen_random_uuid(), 'ST-RICE-001', 'Classic Basmati Rice', '1 kg', 14500, 18000, 16, ARRAY['pantry']::TEXT[], "id", CURRENT_TIMESTAMP FROM "Category" WHERE "slug" = 'staples'
  ON CONFLICT ("sku") DO NOTHING;
INSERT INTO "Product" ("id","sku","name","unit","pricePaise","mrpPaise","stock","tags","categoryId","updatedAt")
  SELECT gen_random_uuid(), 'ST-ATTA-001', 'Whole Wheat Atta', '5 kg', 25500, 28500, 12, ARRAY['pantry']::TEXT[], "id", CURRENT_TIMESTAMP FROM "Category" WHERE "slug" = 'staples'
  ON CONFLICT ("sku") DO NOTHING;
INSERT INTO "Category" ("id","slug","name") VALUES (gen_random_uuid(), 'snacks', 'Snacks') ON CONFLICT ("slug") DO NOTHING;
INSERT INTO "Product" ("id","sku","name","unit","pricePaise","mrpPaise","stock","tags","categoryId","updatedAt")
  SELECT gen_random_uuid(), 'SN-CHIPS-001', 'Masala Potato Chips', '52 g', 4900, 6000, 40, ARRAY['snacks']::TEXT[], "id", CURRENT_TIMESTAMP FROM "Category" WHERE "slug" = 'snacks'
  ON CONFLICT ("sku") DO NOTHING;
INSERT INTO "Product" ("id","sku","name","unit","pricePaise","mrpPaise","stock","tags","categoryId","updatedAt")
  SELECT gen_random_uuid(), 'SN-COOKIES-001', 'Dark Chocolate Cookies', '150 g', 7900, 9900, 24, ARRAY['snacks']::TEXT[], "id", CURRENT_TIMESTAMP FROM "Category" WHERE "slug" = 'snacks'
  ON CONFLICT ("sku") DO NOTHING;
INSERT INTO "Category" ("id","slug","name") VALUES (gen_random_uuid(), 'health-nutrition', 'Health & Nutrition') ON CONFLICT ("slug") DO NOTHING;
INSERT INTO "Product" ("id","sku","name","unit","pricePaise","mrpPaise","stock","tags","categoryId","updatedAt")
  SELECT gen_random_uuid(), 'HN-PB-001', 'High Protein Peanut Butter', '350 g', 29900, 34900, 11, ARRAY['high-protein','vegan']::TEXT[], "id", CURRENT_TIMESTAMP FROM "Category" WHERE "slug" = 'health-nutrition'
  ON CONFLICT ("sku") DO NOTHING;
INSERT INTO "Product" ("id","sku","name","unit","pricePaise","mrpPaise","stock","tags","categoryId","updatedAt")
  SELECT gen_random_uuid(), 'HN-CHIA-001', 'Organic Chia Seeds', '250 g', 24900, 29900, 19, ARRAY['organic','gluten-free']::TEXT[], "id", CURRENT_TIMESTAMP FROM "Category" WHERE "slug" = 'health-nutrition'
  ON CONFLICT ("sku") DO NOTHING;

INSERT INTO "Coupon" ("id","code","discountBps","maxDiscountPaise","minimumPaise") VALUES (gen_random_uuid(), 'QUICK10', 1000, 10000, 0) ON CONFLICT ("code") DO NOTHING;

INSERT INTO "User" ("id","name","phone","email","passwordHash","role","updatedAt") VALUES (gen_random_uuid(), 'Demo Customer', '+919000000001', 'customer@demo.quickkart.in', 'scrypt$32768$8$1$faface49f0baf680dd05cf1d1a8a7f3f$cadc9802c9a3ab1bda849fccd22bdffa03b4e33de12dcfeec8f653bb85750caadd2664664a0a3af6075cd828c4502e19d1b6b0570126ff287148ff02cc663576', 'CUSTOMER', CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO "User" ("id","name","phone","email","passwordHash","role","updatedAt") VALUES (gen_random_uuid(), 'Demo Admin', '+919000000002', 'admin@demo.quickkart.in', 'scrypt$32768$8$1$b1876d0915654e64768a0f2449c41a4f$5793010a977e96227a4176a7baa2ece8a513d2abe243244dc43a3efb67b14f12eac9db96b3ae33c9c37e960e6e12ec275cc4a0215444d7e5f09f1e702f246966', 'ADMIN', CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO "User" ("id","name","phone","email","passwordHash","role","updatedAt") VALUES (gen_random_uuid(), 'Demo Catalog Manager', '+919000000003', 'catalog@demo.quickkart.in', 'scrypt$32768$8$1$3130f3fe2fb7673102a503839483d2f7$6f3e9cb53ce18c5277ffeb9a84501aa8252e17cac42f009a708b07f9f7f8ed609ac09e5574d473fee293d4c52a24e382e1637d06c6ee2ce1e423ec5742d13a1f', 'CATALOG_MANAGER', CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO "User" ("id","name","phone","email","passwordHash","role","updatedAt") VALUES (gen_random_uuid(), 'Demo Order Manager', '+919000000004', 'orders@demo.quickkart.in', 'scrypt$32768$8$1$e07e6ff4ffe71cb7a2047e356824c9a3$ba7baac2cfa5ae2b6c5d701cc39d1ebc2ff705b580a3418ada96be5bbb437326c1e3c9db92a3583e2f87dddfd8ac3550c5985fae943b9576812f80e73528a15d', 'ORDER_MANAGER', CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
INSERT INTO "User" ("id","name","phone","email","passwordHash","role","updatedAt") VALUES (gen_random_uuid(), 'Demo Support Agent', '+919000000005', 'support@demo.quickkart.in', 'scrypt$32768$8$1$fd4429a2177c840952d3dd9beb1485ea$b56a6e58e37133467a9e8b9e943d42edd0a3d086357a6c8433b92bdc4bffb7b947f4f2d70ffebf041f674c56d1f2fb401f9329e4537ba435f14f6af649d4e16d', 'SUPPORT', CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING;
