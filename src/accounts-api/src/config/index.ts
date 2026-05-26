import { DefaultAzureCredential } from "@azure/identity";
import { SecretClient } from "@azure/keyvault-secrets";
import { z } from "zod";

const booleanish = z.preprocess((value) => {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "string") {
    return value.toLowerCase() === "true";
  }

  return false;
}, z.boolean());

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3001),
  DATABASE_URL: z.string().optional(),
  ACCOUNTS_DB_SECRET_NAME: z.string().default("accounts-db-connection-string"),
  KEY_VAULT_URL: z.string().url().optional(),
  STORAGE_CONNECTION_STRING: z.string().optional(),
  STORAGE_ACCOUNT_URL: z.string().url().optional(),
  STORAGE_CONNECTION_SECRET_NAME: z.string().default("banking-statements-connection-string"),
  STORAGE_CONTAINER_NAME: z.string().default("statements"),
  CARDS_API_BASE_URL: z.string().url().default("http://localhost:3002"),
  STATEMENT_WORKER_ENABLED: booleanish.default(false),
  STATEMENT_WORKER_INTERVAL_MS: z.coerce.number().int().positive().default(30000),
  STATEMENT_WORKER_BATCH_SIZE: z.coerce.number().int().positive().default(5)
});

export interface AppConfig {
  nodeEnv: "development" | "test" | "production";
  port: number;
  databaseUrl: string;
  keyVaultUrl?: string;
  storageConnectionString?: string;
  storageAccountUrl?: string;
  storageContainerName: string;
  cardsApiBaseUrl: string;
  statementWorkerEnabled: boolean;
  statementWorkerIntervalMs: number;
  statementWorkerBatchSize: number;
}

let configPromise: Promise<AppConfig> | undefined;

async function resolveSecret(vaultUrl: string | undefined, secretName: string): Promise<string | undefined> {
  if (!vaultUrl) {
    return undefined;
  }

  const credential = new DefaultAzureCredential();
  const client = new SecretClient(vaultUrl, credential);
  const secret = await client.getSecret(secretName);
  return secret.value;
}

export async function getConfig(): Promise<AppConfig> {
  if (!configPromise) {
    configPromise = (async () => {
      const env = envSchema.parse(process.env);
      const databaseUrl = env.DATABASE_URL ?? (await resolveSecret(env.KEY_VAULT_URL, env.ACCOUNTS_DB_SECRET_NAME));
      const storageConnectionString =
        env.STORAGE_CONNECTION_STRING ??
        (await resolveSecret(env.KEY_VAULT_URL, env.STORAGE_CONNECTION_SECRET_NAME));

      if (!databaseUrl) {
        throw new Error("Missing Accounts API database configuration. Set DATABASE_URL or provide KEY_VAULT_URL + ACCOUNTS_DB_SECRET_NAME.");
      }

      return {
        nodeEnv: env.NODE_ENV,
        port: env.PORT,
        databaseUrl,
        keyVaultUrl: env.KEY_VAULT_URL,
        storageConnectionString,
        storageAccountUrl: env.STORAGE_ACCOUNT_URL,
        storageContainerName: env.STORAGE_CONTAINER_NAME,
        cardsApiBaseUrl: env.CARDS_API_BASE_URL.replace(/\/$/, ""),
        statementWorkerEnabled: env.STATEMENT_WORKER_ENABLED,
        statementWorkerIntervalMs: env.STATEMENT_WORKER_INTERVAL_MS,
        statementWorkerBatchSize: env.STATEMENT_WORKER_BATCH_SIZE
      };
    })();
  }

  return configPromise;
}
