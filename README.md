# RevolutionAPI for JavaScript and TypeScript

Read shop data and submit events from Node.js 22 or later. This package uses native `fetch` and includes TypeScript declarations.

[RevolutionAPI Documentation](https://api.revolutionpos.co.uk/docs) · [OpenAPI Contract](https://api.revolutionpos.co.uk/openapi.json) · [Source](https://github.com/GromfrogRyan/RevolutionAPI-JavaScript)

## Get Started

Install the release from GitHub in a server-side project. Git must have access to the repository.

```sh
npm install github:GromfrogRyan/RevolutionAPI-JavaScript#v1.1.0
```

Save this first call as `status.mjs` and run `node status.mjs`. The public status check never sends a key.

```js
import { Client } from '@revolutionpos/api'

console.log(await new Client().getStatus())
```

In HQ, select your shop and open **Integrations → RevolutionAPI → New API Key**. Choose **Read Products** and set `REVOLUTION_KEY` through your server's secret manager. Keep keys out of browser bundles, client applications, source control and logs. Shop queries read live records and count towards the shop allowance.

## Read Products

```js
import { Client, RevolutionError } from '@revolutionpos/api'

const api = new Client(process.env.REVOLUTION_KEY, { timeoutMs: 10000 })
try {
  const result = await api.listProducts(1)
  console.log(result.data.length, result.more, result.version)
} catch (error) {
  if (!(error instanceof RevolutionError)) throw error
  console.error(error.status, error.retryAfter)
}
```

### TypeScript

Use an ESM project with `module` set to `NodeNext`. Types reflect the wire format, including nullable fields and prices in integer pence.

```ts
import { Client, type Product } from '@revolutionpos/api'

export async function firstProduct(key: string): Promise<Product | undefined> {
  const { data } = await new Client(key).listProducts()
  return data[0]
}
```

## Operations

| Method | Shop Scope | Result |
| --- | --- | --- |
| `getStatus()` | Public | Service and API version |
| `listProducts(page)` | `products` | Published offers, base prices and catalogue version |
| `listSales(page)` | `sales` | Paid sale lines before refund adjustments |
| `listTransactions(page)` | `transactions` | Original paid orders including separate tips |
| `listRecipes(page)` | `recipes` | Recipes and ingredient quantities |
| `submitEvent(id, type, data)` | `incoming` | `received` or `duplicate` |

Each list returns `data`, `page` and `more`. Start at page 1 (the default) and increment while `more` is true, up to page 100000. Each page contains up to 50 records. Restart a product import if `version` changes during paging.

### Submit an Event

Use a key with **Submit to Inbox**. Leave **Workflow Event Types** blank to record events only. To advance a paid order, allow the exact event type on the key, configure **Add Incoming Webhook** in the published workflow and send a positive integer `data.order_id`. Check **Webhook Inbox** for the outcome. A receipt only confirms storage.

`await api.submitEvent('stock-01', 'stock.checked', { sku: 'BREAD', count: 12 })` records an example stock count in the inbox. Use a unique ID per shop and keep it unchanged on retry. A duplicate ID does not run an action again. IDs and types allow 1–80 ASCII letters, digits, dots, underscores, colons or dashes. Send a JSON object or array, keeping the complete request within 16,384 bytes. Limit `data` to 22 nested containers, counting the outer object or array. Exclude secrets and personal data.

### Handle Errors

Requests go directly to `https://api.revolutionpos.co.uk/v1/` with a ten-second default timeout. The client never follows redirects or retries automatically. Invalid arguments raise `TypeError` or `RangeError`. `RevolutionError` exposes a nullable HTTP `status` and `retryAfter` in seconds. Check the key for 401, shop access and scopes for 403, and input for 422. Respect the retry delay on 429 and use backoff on 503. An interrupted event request may have been accepted.

## Test Locally

Run `node --test test/*.test.js` from the repository root. With TypeScript 5.9 installed, run `npm run typecheck`. The tests use mocked HTTP responses and require no shop key.

## New Reads in v1.1.0

| Method | Endpoint | Permission |
| --- | --- | --- |
| `listCustomers(page)` | `GET /v1/customers` | `customers` |
| `listStockLevels(page)` | `GET /v1/stock` | `stock` |
| `listOrders(page)` | `GET /v1/orders` | `orders` |
| `listPromotions(page)` | `GET /v1/promotions` | `promotions` |

Ultimate includes these reads by default. Shop overrides still apply. Create a new scoped key for the permissions you need. Customers includes email and phone. Keep these values private. Orders return item summaries and an optional customer ID.

Stock requires RevolutionInventory. Null available units means no known cap. Check the sold-out flag for the smallest pack and restart paging if the catalogue version changes. Promotions require RevolutionPromotions. Check the effective dates and qualifying items. Percentage values are in basis points and monetary values are in pence.

[API reference and examples](https://api.revolutionpos.co.uk/docs) · [Postman collection](https://api.revolutionpos.co.uk/docs?download=postman)
