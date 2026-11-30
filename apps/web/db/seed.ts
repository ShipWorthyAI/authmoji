import { eq } from "drizzle-orm";

import { accounts, client, db, users } from "./index";

async function main() {
  console.log("Start seeding ...");

  const rootEmail = process.env.AUTHMOJI_ROOT_EMAIL ?? "admin@authmoji.com";
  const rootTel = process.env.AUTHMOJI_ROOT_TEL || null;

  await db
    .insert(users)
    .values({
      name: "Authmoji",
      email: rootEmail,
      emailVerified: true,
      tel: rootTel,
    })
    .onConflictDoNothing({ target: users.email });

  const [rootUser] = await db
    .select()
    .from(users)
    .where(eq(users.email, rootEmail))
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
