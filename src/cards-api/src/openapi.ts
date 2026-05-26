import swaggerJsdoc from "swagger-jsdoc";

export function createOpenApiSpec() {
  return swaggerJsdoc({
    definition: {
      openapi: "3.0.3",
      info: {
        title: "Cards API",
        version: "1.0.0",
        description: "Cards, card controls, and card transactions for the banking platform."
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
            required: false
          }
        },
        schemas: {
          Card: {
            type: "object",
            properties: {
              id: { type: "string", format: "uuid" },
              customerId: { type: "string", format: "uuid" },
              linkedAccountId: { type: "string", format: "uuid" },
              maskedPan: { type: "string" },
              last4: { type: "string" },
              cardNetwork: { type: "string", enum: ["VISA", "MASTERCARD", "AMEX", "OTHER"] },
              cardType: { type: "string", enum: ["DEBIT", "CREDIT"] },
              status: { type: "string", enum: ["ACTIVE", "BLOCKED", "EXPIRED"] },
              availableLimit: { type: "number", nullable: true },
              createdAt: { type: "string", format: "date-time" },
              updatedAt: { type: "string", format: "date-time" }
            }
          },
          CardTransaction: {
            type: "object",
            properties: {
              id: { type: "string", format: "uuid" },
              cardId: { type: "string", format: "uuid" },
              linkedAccountId: { type: "string", format: "uuid" },
              merchantName: { type: "string" },
              merchantCategory: { type: "string" },
              amount: { type: "number" },
              currency: { type: "string" },
              direction: { type: "string", enum: ["DEBIT", "REFUND"] },
              authorizationCode: { type: "string", nullable: true },
              status: { type: "string", enum: ["PENDING", "BOOKED", "REVERSED"] },
              bookedAt: { type: "string", format: "date-time" },
              createdAt: { type: "string", format: "date-time" }
            }
          },
          PagedCardTransactions: {
            type: "object",
            properties: {
              data: {
                type: "array",
                items: { $ref: "#/components/schemas/CardTransaction" }
              },
              page: { type: "integer" },
              pageSize: { type: "integer" },
              total: { type: "integer" }
            }
          },
          CardActionRequest: {
            type: "object",
            properties: {
              reason: { type: "string" }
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
        "/api/cards": {
          get: {
            summary: "List customer cards",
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
              "200": { description: "Cards list" }
            }
          }
        },
        "/api/cards/{cardId}": {
          get: {
            summary: "Get one card",
            parameters: [
              { $ref: "#/components/parameters/CorrelationIdHeader" },
              { in: "path", name: "cardId", required: true, schema: { type: "string", format: "uuid" } }
            ],
            responses: {
              "200": {
                description: "Card details"
              }
            }
          }
        },
        "/api/cards/{cardId}/transactions": {
          get: {
            summary: "Card transactions",
            parameters: [
              { $ref: "#/components/parameters/CorrelationIdHeader" },
              { in: "path", name: "cardId", required: true, schema: { type: "string", format: "uuid" } },
              { in: "query", name: "from", schema: { type: "string", format: "date-time" } },
              { in: "query", name: "to", schema: { type: "string", format: "date-time" } },
              { in: "query", name: "page", schema: { type: "integer", default: 1 } },
              { in: "query", name: "pageSize", schema: { type: "integer", default: 25 } }
            ],
            responses: {
              "200": {
                description: "Paged card transactions"
              }
            }
          }
        },
        "/api/cards/account-links/{accountId}/transactions": {
          get: {
            summary: "Internal account-linked card transactions",
            parameters: [
              { $ref: "#/components/parameters/CorrelationIdHeader" },
              { in: "path", name: "accountId", required: true, schema: { type: "string", format: "uuid" } },
              { in: "query", name: "from", schema: { type: "string", format: "date-time" } },
              { in: "query", name: "to", schema: { type: "string", format: "date-time" } },
              { in: "query", name: "page", schema: { type: "integer", default: 1 } },
              { in: "query", name: "pageSize", schema: { type: "integer", default: 25 } }
            ],
            responses: {
              "200": {
                description: "Paged card transactions for linked account"
              }
            }
          }
        },
        "/api/cards/{cardId}/block": {
          post: {
            summary: "Block a card",
            parameters: [
              { $ref: "#/components/parameters/CorrelationIdHeader" },
              { $ref: "#/components/parameters/IdempotencyKeyHeader" },
              { in: "path", name: "cardId", required: true, schema: { type: "string", format: "uuid" } }
            ],
            requestBody: {
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/CardActionRequest" }
                }
              }
            },
            responses: {
              "200": { description: "Updated card state" }
            }
          }
        },
        "/api/cards/{cardId}/unblock": {
          post: {
            summary: "Unblock a card",
            parameters: [
              { $ref: "#/components/parameters/CorrelationIdHeader" },
              { $ref: "#/components/parameters/IdempotencyKeyHeader" },
              { in: "path", name: "cardId", required: true, schema: { type: "string", format: "uuid" } }
            ],
            requestBody: {
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/CardActionRequest" }
                }
              }
            },
            responses: {
              "200": { description: "Updated card state" }
            }
          }
        },
        "/api/cards/{cardId}/limits": {
          get: {
            summary: "Get card limits",
            parameters: [
              { $ref: "#/components/parameters/CorrelationIdHeader" },
              { in: "path", name: "cardId", required: true, schema: { type: "string", format: "uuid" } }
            ],
            responses: {
              "200": { description: "Card limits" }
            }
          }
        }
      }
    },
    apis: []
  });
}
