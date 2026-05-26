import "express-async-errors";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import { correlationIdMiddleware } from "./middleware/correlationId";
import { errorHandler } from "./middleware/errorHandler";
import { createOpenApiSpec } from "./openapi";
import cardsRouter from "./routes/cards";
import cardTransactionsRouter from "./routes/cardTransactions";

export function createApp() {
  const app = express();
  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: "1mb" }));
  app.use(correlationIdMiddleware);

  app.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "cards-api",
      timestamp: new Date().toISOString()
    });
  });

  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(createOpenApiSpec(), { explorer: true }));
  app.use("/api/cards", cardTransactionsRouter);
  app.use("/api/cards", cardsRouter);
  app.use(errorHandler);

  return app;
}
