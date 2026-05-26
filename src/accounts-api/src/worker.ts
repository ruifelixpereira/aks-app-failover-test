import { getConfig } from "./config";
import { disconnectPrisma } from "./db/client";
import { processPendingStatements } from "./services/statementService";

let stopped = false;

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const config = await getConfig();
  if (!config.statementWorkerEnabled) {
    console.log("Statement worker disabled. Set STATEMENT_WORKER_ENABLED=true to process jobs.");
    return;
  }

  console.log(`Statement worker started; polling every ${config.statementWorkerIntervalMs}ms`);

  const stop = async () => {
    stopped = true;
    await disconnectPrisma();
    process.exit(0);
  };

  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);

  while (!stopped) {
    try {
      const processed = await processPendingStatements(config.statementWorkerBatchSize);
      if (processed > 0) {
        console.log(`Processed ${processed} statement job(s).`);
      }
    } catch (error) {
      console.error("Statement worker iteration failed", error);
    }

    await sleep(config.statementWorkerIntervalMs);
  }
}

main().catch(async (error) => {
  console.error(error);
  await disconnectPrisma();
  process.exit(1);
});
