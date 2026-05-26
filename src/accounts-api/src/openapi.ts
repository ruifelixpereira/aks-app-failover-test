import swaggerJsdoc from "swagger-jsdoc";

export function createOpenApiSpec() {
  return swaggerJsdoc({
    definition: {
      openapi: "3.0.3",
      info: {
        title: "Accounts API",
        version: "1.0.0",
        description: "Accounts, movements, transfers, balances, and statement orchestration for the banking platform."
      },
      components: {
        parameters: {
          CorrelationIdHeader: {
            in: "header",
            name: "x-correlation-id",
            schema: { type: "string", format: "uuid" },
            required: false
          },
          IdempotencyKeyHeader: {
            in: "header",
            name: "idempotency-key",
            schema: { type: "string" },
            required: false,
            description: "Replay-safe key for financial write operations."
          }
        },
        schemas: {
          Account: {
            type: "object",
            properties: {
              id: { type: "string", format: "uuid" },
              customerId: { type: "string", format: "uuid" },
              iban: { type: "string" },
              accountType: { type: "string", enum: ["CHECKING", "SAVINGS", "CURRENT"] },
              currency: { type: "string" },
              availableBalance: { type: "number" },
              ledgerBalance: { type: "number" },
              status: { type: "string", enum: ["ACTIVE", "BLOCKED", "CLOSED"] },
              createdAt: { type: "string", format: "date-time" },
              updatedAt: { type: "string", format: "date-time" }
            }
          },
          Transaction: {
            type: "object",
            properties: {
              id: { type: "string", format: "uuid" },
              accountId: { type: "string", format: "uuid" },
              transactionType: { type: "string", enum: ["CREDIT", "DEBIT", "TRANSFER_IN", "TRANSFER_OUT"] },
              amount: { type: "number" },
              currency: { type: "string" },
              description: { type: "string" },
              reference: { type: "string", nullable: true },
              counterpartyAccountId: { type: "string", format: "uuid", nullable: true },
              bookedAt: { type: "string", format: "date-time" },
              createdAt: { type: "string", format: "date-time" }
            }
          },
          StatementJob: {
            type: "object",
            properties: {
              id: { type: "string", format: "uuid" },
              accountId: { type: "string", format: "uuid" },
              fromDate: { type: "string", format: "date-time" },
              toDate: { type: "string", format: "date-time" },
              includeCards: { type: "boolean" },
              exportFormat: { type: "string", enum: ["PDF", "CSV"] },
              status: { type: "string", enum: ["PENDING", "PROCESSING", "COMPLETED", "FAILED"] },
              blobUrl: { type: "string", nullable: true },
              createdAt: { type: "string", format: "date-time" },
              completedAt: { type: "string", format: "date-time", nullable: true }
            }
          },
          PagedTransactions: {
            type: "object",
            properties: {
              data: {
                type: "array",
                items: { $ref: "#/components/schemas/Transaction" }
              },
              page: { type: "integer" },
              pageSize: { type: "integer" },
              total: { type: "integer" }
            }
          },
          MovementRequest: {
            type: "object",
            required: ["amount", "currency", "direction", "description"],
            properties: {
              amount: { type: "number", minimum: 0.01 },
              currency: { type: "string", minLength: 3, maxLength: 3 },
              direction: { type: "string", enum: ["credit", "debit"] },
              description: { type: "string" },
              reference: { type: "string" }
            }
          },
          TransferRequest: {
            type: "object",
            required: ["destinationAccountId", "amount", "currency"],
            properties: {
              destinationAccountId: { type: "string", format: "uuid" },
              amount: { type: "number", minimum: 0.01 },
              currency: { type: "string", minLength: 3, maxLength: 3 },
              reference: { type: "string" },
              description: { type: "string" }
            }
          },
          StatementRequest: {
            type: "object",
            required: ["accountId", "fromDate", "toDate", "includeCards", "exportFormat"],
            properties: {
              accountId: { type: "string", format: "uuid" },
              fromDate: { type: "string", format: "date-time" },
              toDate: { type: "string", format: "date-time" },
              includeCards: { type: "boolean" },
              exportFormat: { type: "string", enum: ["PDF", "CSV"] }
            }
          }
        }
      },
      paths: {
        "/health": {
          get: {
            summary: "Health check",
            responses: {
              "200": {
                description: "Service health"
              }
            }
          }
        },
        "/api/accounts": {
          get: {
            summary: "List customer accounts",
            parameters: [
              { $ref: "#/components/parameters/CorrelationIdHeader" },
              {
                in: "query",
                name: "customerId",
                required: false,
                schema: { type: "string", format: "uuid" }
              }
            ],
            responses: {
              "200": {
                description: "Accounts list"
              }
            }
          }
        },
        "/api/accounts/{accountId}": {
          get: {
            summary: "Get one account",
            parameters: [
              { $ref: "#/components/parameters/CorrelationIdHeader" },
              {
                in: "path",
                name: "accountId",
                required: true,
                schema: { type: "string", format: "uuid" }
              }
            ],
            responses: {
              "200": {
                description: "Account details"
              }
            }
          }
        },
        "/api/accounts/{accountId}/transactions": {
          get: {
            summary: "List account transactions",
            parameters: [
              { $ref: "#/components/parameters/CorrelationIdHeader" },
              {
                in: "path",
                name: "accountId",
                required: true,
                schema: { type: "string", format: "uuid" }
              },
              { in: "query", name: "from", schema: { type: "string", format: "date-time" } },
              { in: "query", name: "to", schema: { type: "string", format: "date-time" } },
              { in: "query", name: "page", schema: { type: "integer", default: 1 } },
              { in: "query", name: "pageSize", schema: { type: "integer", default: 25 } }
            ],
            responses: {
              "200": {
                description: "Paged transactions"
              }
            }
          }
        },
        "/api/accounts/{accountId}/movements": {
          post: {
            summary: "Register movement",
            parameters: [
              { $ref: "#/components/parameters/CorrelationIdHeader" },
              { $ref: "#/components/parameters/IdempotencyKeyHeader" },
              {
                in: "path",
                name: "accountId",
                required: true,
                schema: { type: "string", format: "uuid" }
              }
            ],
            requestBody: {
              required: true,
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/MovementRequest" }
                }
              }
            },
            responses: {
              "201": {
                description: "Movement recorded"
              }
            }
          }
        },
        "/api/accounts/{accountId}/transfers": {
          post: {
            summary: "Transfer money",
            parameters: [
              { $ref: "#/components/parameters/CorrelationIdHeader" },
              { $ref: "#/components/parameters/IdempotencyKeyHeader" },
              {
                in: "path",
                name: "accountId",
                required: true,
                schema: { type: "string", format: "uuid" }
              }
            ],
            requestBody: {
              required: true,
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/TransferRequest" }
                }
              }
            },
            responses: {
              "201": {
                description: "Transfer completed"
              }
            }
          }
        },
        "/api/accounts/{accountId}/balance": {
          get: {
            summary: "Get balance",
            parameters: [
              { $ref: "#/components/parameters/CorrelationIdHeader" },
              {
                in: "path",
                name: "accountId",
                required: true,
                schema: { type: "string", format: "uuid" }
              }
            ],
            responses: {
              "200": {
                description: "Current account balance"
              }
            }
          }
        },
        "/api/statements": {
          post: {
            summary: "Request statement generation",
            parameters: [
              { $ref: "#/components/parameters/CorrelationIdHeader" },
              { $ref: "#/components/parameters/IdempotencyKeyHeader" }
            ],
            requestBody: {
              required: true,
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/StatementRequest" }
                }
              }
            },
            responses: {
              "202": {
                description: "Statement job accepted"
              }
            }
          }
        },
        "/api/statements/{statementId}": {
          get: {
            summary: "Get statement job status",
            parameters: [
              { $ref: "#/components/parameters/CorrelationIdHeader" },
              {
                in: "path",
                name: "statementId",
                required: true,
                schema: { type: "string", format: "uuid" }
              }
            ],
            responses: {
              "200": {
                description: "Statement job"
              }
            }
          }
        },
        "/api/statements/{statementId}/download": {
          get: {
            summary: "Download statement",
            parameters: [
              { $ref: "#/components/parameters/CorrelationIdHeader" },
              {
                in: "path",
                name: "statementId",
                required: true,
                schema: { type: "string", format: "uuid" }
              }
            ],
            responses: {
              "200": {
                description: "Statement file stream"
              },
              "302": {
                description: "Redirect to blob URL when direct download is configured"
              }
            }
          }
        }
      }
    },
    apis: []
  });
}
