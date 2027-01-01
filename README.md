# RevolutionAPI for JavaScript and TypeScript

Read shop data and submit events from Node.js 22 or later. This package uses native `fetch` and includes TypeScript declarations.

[RevolutionAPI Documentation](https://api.revolutionpos.co.uk/docs) · [OpenAPI Contract](https://api.revolutionpos.co.uk/openapi.json) · [Source](https://github.com/GromfrogRyan/RevolutionAPI-JavaScript)

## Get Started

Install the release from GitHub in a server-side project. Git must have access to the repository.

```sh
npm install github:GromfrogRyan/RevolutionAPI-JavaScript#v1.3.0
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

## Query Categories and Try a Sandbox Write

Reuse the authenticated client above with the categories and sandbox permissions. The first call reads real category IDs and names with pagination totals. The second creates a fictional customer in the key's sandbox. To use sample data throughout, change `categories` to `sandbox/categories` in the first call.

```js
const categories = await api.callApi('GET', 'categories', { fields: 'id,name', meta: 'true' })
const created = await api.callApi('POST', 'sandbox/customers', {}, { name: 'Example' }, 'customer-041')
```

Pass a path relative to `/v1/`, such as `products/42`. GET accepts unencoded query values. Use `page` and `per_page` to paginate, `sort` with `order` for sorting and comma-separated `fields` or `ids` to select records. For products, `include=stock,images,promotions` needs the corresponding permissions on live data. The response preserves the full JSON envelope. See the [operation list](sdk.json) and [API documentation](https://api.revolutionpos.co.uk/docs) for supported parameters.

For POST and PATCH, leave the query empty and send a JSON object. Give each new write a unique `Idempotency-Key` of 8–100 ASCII letters, digits or `._:-`. Retry the same path and method with the same key and identical JSON bytes. Reusing the key for a different request returns HTTP 409. The JSON limit is 128 KiB, or 3 MiB for image uploads including base64. Quotes require no idempotency key. Keep using the event helper for incoming events.

## Find Records in v1.3.0

Pass filters as a plain object after the page number. The page argument still defaults to 1. Use the same client as above and replace the sample filters with values from your shop.

```js
const matches = await api.listProducts(1, {
  q: 'Flat White', sku: 'COFFEE-FW',
  classification_id: 7, min_price_pence: 200
})
if (matches.data.length) {
  const product = await api.getProduct(matches.data[0].id)
  console.log(product.data.price_pence, 'pence')
}
```

The API checks which filters each resource accepts. Pass raw values and let the SDK encode them. Use `per_page` to request 1–50 records and keep `page` separate from the filters. Read `data` and increment `page` while `more` is true, up to page 100000. Keep filters unchanged between pages. If `version` changes during a product or stock import, restart at page 1.

With the `stock` permission, use `await api.listStockLevels(1, { out_of_stock: true })` to find products that cannot fulfil their smallest selling option. The single stock lookup takes a product ID. Other single reads use the positive integer `id` from the matching list.

## Operations

Each single read returns one record in `data`. Product and stock responses include the catalogue `version`. A request for a missing record or one outside the shop returns HTTP 404.

| List | Single Record | Shop Scope |
| --- | --- | --- |
| `listProducts(page, filters)` | `getProduct(id)` | `products` |
| `listSales(page, filters)` | `getSale(id)` | `sales` |
| `listTransactions(page, filters)` | `getTransaction(id)` | `transactions` |
| `listRecipes(page, filters)` | `getRecipe(id)` | `recipes` |
| `listCustomers(page, filters)` | `getCustomer(id)` | `customers` |
| `listStockLevels(page, filters)` | `getStockLevel(productId)` | `stock` |
| `listOrders(page, filters)` | `getOrder(id)` | `orders` |
| `listPromotions(page, filters)` | `getPromotion(id)` | `promotions` |

`getStatus()` is public. `submitEvent(id, type, data)` requires `incoming` and returns a status of `received` or `duplicate`.

### Read the Results

- Products include published selling options, modifiers and declarations when available. Prices are in pence. A missing or null allergen declaration means unknown.
- Sales are original paid lines before refund adjustments. Transactions cover paid orders with separate tips. Orders include item details and an optional customer ID.
- Customer responses can include email addresses and phone numbers. Keep these private. The Ultimate plan includes customers, stock, orders and promotions by default. Shop overrides and key permissions still apply.
- Recipes require RevolutionKitchenBook. Stock requires RevolutionInventory. A null `available_units` means no known limit.
- Promotions require RevolutionPromotions. Check effective dates and qualifying items. Percentage values are in basis points and monetary values are in pence.

### Submit an Event

Use a key with **Submit to Inbox**. Leave **Workflow Event Types** blank to record events only. To advance a paid order, allow the exact event type on the key, configure **Add Incoming Webhook** in the published workflow and send a positive integer `data.order_id`. Check **Webhook Inbox** for the outcome. A receipt only confirms storage.

`await api.submitEvent('stock-01', 'stock.checked', { sku: 'BREAD', count: 12 })` records an example stock count in the inbox. Use a unique ID per shop and keep it unchanged on retry. A duplicate ID does not run an action again. IDs and types allow 1–80 ASCII letters, digits, dots, underscores, colons or dashes. Send a JSON object or array, keeping the complete request within 16,384 bytes. Limit `data` to 22 nested containers, counting the outer object or array. Exclude secrets and personal data.

### Handle Errors

Requests go directly to `https://api.revolutionpos.co.uk/v1/` with a ten-second default timeout. The client never follows redirects or retries automatically. Invalid arguments raise `TypeError` or `RangeError`. `RevolutionError` exposes a nullable HTTP `status` and `retryAfter` in seconds. Check the key for 401, shop access and scopes for 403, the record ID for 404 and input for 422. Respect the retry delay on 429 and use backoff on 503. An interrupted event request may have been accepted.

## Test Locally

Run `node --test test/*.test.js` from the repository root. With TypeScript 5.9 installed, run `npm run typecheck`. The tests use mocked HTTP responses and require no shop key.

[API Reference and Examples](https://api.revolutionpos.co.uk/docs) · [Postman Collection](https://api.revolutionpos.co.uk/docs?download=postman)
