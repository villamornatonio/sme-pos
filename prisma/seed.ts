import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
import { DEFAULT_SETTINGS } from "../src/lib/settings";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL?.toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const name = process.env.SEED_ADMIN_NAME;
  if (!email || !password || !name) {
    throw new Error("Set SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD and SEED_ADMIN_NAME before seeding.");
  }

  await prisma.setting.upsert({
    where: { id: "app" },
    create: { id: "app", data: DEFAULT_SETTINGS },
    update: {},
  });
  await prisma.user.upsert({
    where: { email },
    create: { name, email, role: "ADMIN", passwordHash: await hash(password, 12) },
    update: {},
  });

  const categoryNames = ["Grocery", "Drinks", "Household", "Snacks"];
  const categories = await Promise.all(
    categoryNames.map((categoryName) =>
      prisma.category.upsert({
        where: { name: categoryName },
        update: {},
        create: { name: categoryName },
      }),
    ),
  );
  const products = [
    ["Full Cream Milk 2L", "MILK-2L", "941000001", 3.2, 5.8, 32, "Drinks"],
    ["Sparkling Water 500ml", "WATER-500", "941000002", 1.25, 2.5, 48, "Drinks"],
    ["Sourdough Bread", "BREAD-SD", "941000003", 4.1, 7.5, 10, "Grocery"],
    ["Free Range Eggs 6pk", "EGGS-6", "941000004", 4.5, 7.9, 18, "Grocery"],
    ["Roasted Almonds 200g", "ALMOND-200", "941000005", 3.9, 6.5, 7, "Snacks"],
    ["Sea Salt Crisps", "CRISP-SALT", "941000006", 1.45, 3.2, 36, "Snacks"],
    ["Paper Towels 2pk", "TOWEL-2", "941000007", 2.6, 5.2, 4, "Household"],
    ["Dishwashing Liquid", "DISH-500", "941000008", 2.1, 4.8, 22, "Household"],
  ] as const;
  for (const [productName, sku, barcode, cost, price, stock, categoryName] of products) {
    await prisma.product.upsert({
      where: { sku },
      update: {},
      create: {
        name: productName,
        sku,
        barcode,
        categoryId: categories.find((category) => category.name === categoryName)!.id,
        costPrice: cost,
        sellingPrice: price,
        stock,
        minimumStock: 6,
        taxable: true,
      },
    });
  }
  console.log(`Seeded administrator ${email} and ${products.length} development products.`);
}

main().finally(() => prisma.$disconnect());
