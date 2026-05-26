import { DefaultAzureCredential } from "@azure/identity";
import { SecretClient } from "@azure/keyvault-secrets";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3002),
  DATABASE_URL: z.string().optional(),
  CARDS_DB_SECRET_NAME: z.string().default("cards-db-connection-string"),
  KEY_VAULT_URL: z.string().url().optional()
});

export interface AppConfig {
  nodeEnv: "development" | "test" | "production";
  port: number;
  databaseUrl: string;
  keyVaultUrl?: string;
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
      const databaseUrl = env.DATABASE_URL ?? (await resolveSecret(env.KEY_VAULT_URL, env.CARDS_DB_SECRET_NAME));
      if (!databaseUrl) {
        throw new Error("Missing Cards API database configuration. Set DATABASE_URL or provide KEY_VAULT_URL + CARDS_DB_SECRET_NAME.");
      }

      return {
        nodeEnv: env.NODE_ENV,
        port: env.PORT,
        databaseUrl,
        keyVaultUrl: env.KEY_VAULT_URL
      };
    })();
  }

  return configPromise;
}
