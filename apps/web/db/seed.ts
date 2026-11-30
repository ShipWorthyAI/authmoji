import { eq } from "drizzle-orm";

import { accounts, client, db, users } from "./index";

async function main() {
  console.log("Start seeding ...");

  const rootTel = "5550100000";

  await db
    .insert(users)
    .values({ tel: rootTel })
    .onConflictDoNothing({ target: users.tel });

  const [rootUser] = await db
    .select()
    .from(users)
    .where(eq(users.tel, rootTel))
    .limit(1);

  if (!rootUser) {
    throw new Error("Failed to seed or retrieve root user");
  }

  await db
    .insert(accounts)
    .values({
      name: "Authmoji",
      domain: "app.authmoji.com",
      secret: process.env.AUTHMOJI_SECRET || crypto.randomUUID(),
      ownerId: rootUser.id,
    })
    .onConflictDoNothing({ target: accounts.domain });

  // TODO: seed products and prices

  console.log("Seeding finished.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await client.end();
  });
