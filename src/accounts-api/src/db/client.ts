import { PrismaClient } from "@prisma/client";
import { getConfig } from "../config";

let prismaPromise: Promise<PrismaClient> | undefined;

export async function getPrisma(): Promise<PrismaClient> {
  if (!prismaPromise) {
    prismaPromise = (async () => {
      const config = await getConfig();
      return new PrismaClient({
        datasources: {
          db: {
            url: config.databaseUrl
          }
        }
      });
    })();
  }

  return prismaPromise;
}

export async function disconnectPrisma(): Promise<void> {
  if (prismaPromise) {
    const prisma = await prismaPromise;
    await prisma.$disconnect();
    prismaPromise = undefined;
  }
}
