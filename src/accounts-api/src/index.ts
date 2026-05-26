import { createServer } from "http";
import { createApp } from "./app";
import { getConfig } from "./config";
import { disconnectPrisma } from "./db/client";

async function main() {
  const config = await getConfig();
  const app = createApp();
  const server = createServer(app);

  server.listen(config.port, () => {
    console.log(`Accounts API listening on port ${config.port}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await disconnectPrisma();
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
