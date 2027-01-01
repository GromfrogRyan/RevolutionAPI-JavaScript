import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Client, RevolutionError } from '@revolutionpos/api'

const key = 'fixture-only'
const base = 'https://api.revolutionpos.co.uk/v1/'
const client = new Client(key)

test('status never uses a key and all lists use only the bearer header', async t => {
  const requests = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    requests.push([url, init])
    return Response.json(url.endsWith('/status') ? { service: 'RevolutionAPI', version: 1 }
      : { page: Number(new URL(url).searchParams.get('page')), more: true, data: [], version: null })
  })
  assert.equal((await client.getStatus()).version, 1)
  assert.equal((await new Client().getStatus()).service, 'RevolutionAPI')
  assert.equal((await client.listProducts()).version, null)
  assert.equal((await client.listSales(2)).more, true)
  assert.equal((await client.listTransactions(3)).page, 3)
  assert.deepEqual((await client.listRecipes(100000)).data, [])
  assert.equal((await client.listCustomers(2)).page, 2)
  assert.equal((await client.listStockLevels(2)).page, 2)
  assert.equal((await client.listOrders(2)).page, 2)
  assert.equal((await client.listPromotions(2)).page, 2)
  const paths = ['status', 'status', 'products?page=1', 'sales?page=2', 'transactions?page=3', 'recipes?page=100000',
    'customers?page=2', 'stock?page=2', 'orders?page=2', 'promotions?page=2']
  assert.deepEqual(requests.map(([url]) => url), paths.map(p => base + p))
  for (const [url, init] of requests) {
    assert.equal(init.method, 'GET')
    assert.equal(init.body, undefined)
    assert.equal(init.headers.Accept, 'application/json')
    assert.equal(init.headers.Authorization, url.endsWith('/status') ? undefined : 'Bearer ' + key)
    assert.equal(init.redirect, 'manual')
    assert.ok(init.signal instanceof AbortSignal)
  }
  assert.ok(!JSON.stringify(client).includes(key))
})

test('filtered lists and record lookups preserve nested data and versions', async t => {
  const reads = [
    ['products', 'Product', { q: 'Tea & café #1', sku: 'B/1?=+', classification_id: 12, min_price_pence: 0 },
      'q=Tea%20%26%20caf%C3%A9%20%231&sku=B%2F1%3F%3D%2B&classification_id=12&min_price_pence=0'],
    ['sales', 'Sale', { sku: 'BREAD' }, 'sku=BREAD'],
    ['transactions', 'Transaction', { method: 'cash' }, 'method=cash'],
    ['recipes', 'Recipe', { q: 'Bread' }, 'q=Bread'],
    ['customers', 'Customer', { q: 'Morgan' }, 'q=Morgan'],
    ['stock', 'StockLevel', { out_of_stock: false }, 'out_of_stock=0'],
    ['orders', 'Order', { state: 'paid' }, 'state=paid'],
    ['promotions', 'Promotion', { active: true }, 'active=1']
  ]
  let result
  const fake = t.mock.method(globalThis, 'fetch', async () => Response.json(result))
  for (const [resource, name, filters, encoded] of reads) {
    const record = { [resource === 'stock' ? 'product_id' : 'id']: 42 }
    if (resource === 'products') Object.assign(record, {
      selling_options: [{ code: 'each', units: 1 }], modifiers: [{ choice: { max: 2 } }], contains_codes: null
    })
    const version = ['products', 'stock'].includes(resource) ? { version: 3 } : {}
    result = { data: [record], page: 3, more: false, ...version }
    assert.deepEqual(await client['list' + name + 's'](3, filters), result)
    assert.equal(fake.mock.calls.at(-1).arguments[0], base + resource + '?page=3&' + encoded)
    result = { data: record, ...version }
    assert.deepEqual(await client['get' + name](42), result)
    const [url, init] = fake.mock.calls.at(-1).arguments
    assert.equal(url, base + resource + '/42')
    assert.equal(init.method, 'GET')
    assert.equal(init.headers.Authorization, 'Bearer ' + key)
  }
})

test('rejects unsafe IDs, reserved filters, malformed data and missing records', async t => {
  const responses = [Response.json({ data: [] }), new Response(key, { status: 404 })]
  const fake = t.mock.method(globalThis, 'fetch', async () => responses.shift())
  for (const id of [0, -1, '42', '1/stock', true, 2.5, 2 ** 53]) {
    await assert.rejects(client.getProduct(id), RangeError)
  }
  for (const filters of [{ page: 2 }, { 'page[]': 1 }, { q: [] }, { q: null }, { 'q&page': 4 }, []]) {
    await assert.rejects(client.listOrders(1, filters), TypeError)
  }
  await assert.rejects(new Client().getPromotion(1), TypeError)
  assert.equal(fake.mock.callCount(), 0)
  await assert.rejects(client.getOrder(1), RevolutionError)
  await assert.rejects(client.getStockLevel(1), { status: 404 })
})

test('submits JSON and preserves duplicate acknowledgements', async t => {
  let requests = 0
  const event = { id: 'sample:1', type: 'stock.checked', data: { sku: 'COFFEE', count: 3 } }
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, base + 'webhooks')
    assert.equal(init.method, 'POST')
    assert.equal(init.redirect, 'manual')
    assert.equal(init.headers.Authorization, 'Bearer ' + key)
    assert.equal(init.headers['Content-Type'], 'application/json')
    assert.deepEqual(JSON.parse(init.body), event)
    return ++requests === 1 ? Response.json({ status: 'received' }, { status: 202 })
      : Response.json({ status: 'duplicate' })
  })
  for (const expected of ['received', 'duplicate']) {
    const result = await client.submitEvent(event.id, event.type, event.data)
    assert.equal(result.status, expected)
  }
  assert.equal(requests, 2)
})

test('rejects invalid requests before contacting the API', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', () => { throw new Error() })
  assert.throws(() => new Client(key + '\r\n'), TypeError)
  assert.throws(() => new Client(key, { timeoutMs: 0 }), RangeError)
  await assert.rejects(new Client().listProducts(), TypeError)
  for (const page of [0, 100001, 1.2, true, '2']) await assert.rejects(client.listSales(page), RangeError)
  for (const data of [null, 'bad', { a: NaN }, { a: '\ud800' }]) {
    await assert.rejects(client.submitEvent('a', 'type', data), TypeError)
  }
  await assert.rejects(client.submitEvent('a', 'bad type', {}), TypeError)
  await assert.rejects(client.submitEvent('a'.repeat(81), 'stock.checked', []), TypeError)
  assert.equal(fetchMock.mock.callCount(), 0)
})

test('accepts exactly 16 KiB and the maximum data nesting, rejects larger events', async t => {
  const fake = t.mock.method(globalThis, 'fetch', async () => Response.json({ status: 'received' }, { status: 202 }))
  const overhead = Buffer.byteLength(JSON.stringify({ id: 'i', type: 't', data: [''] }))
  const exact = 'x'.repeat(16384 - overhead)
  await client.submitEvent('i', 't', [exact])
  await assert.rejects(client.submitEvent('i', 't', [exact + '£']), RangeError)
  let nested = []
  for (let k = 1; k < 22; k++) nested = [nested]
  await client.submitEvent('j', 't', nested)
  await assert.rejects(client.submitEvent('j', 't', [nested]), TypeError)
  assert.equal(fake.mock.callCount(), 2)
})

test('surfaces status and retry delay, suppresses sensitive errors, never follows redirects', async t => {
  const responses = [
    new Response(key, { status: 429, headers: { 'Retry-After': '60' } }),
    new Response(key, { status: 302, headers: { Location: 'https://example.invalid/' } }),
    new Response(key),
    Response.json({ page: 99, more: false, data: [] })
  ]
  const fake = t.mock.method(globalThis, 'fetch', async () => {
    if (!responses.length) throw new Error(key)
    return responses.shift()
  })
  for (const [status, wait] of [[429, 60], [302, null], [200, null], [null, null], [null, null]]) {
    await assert.rejects(client.listRecipes(), error => {
      assert.ok(error instanceof RevolutionError)
      assert.equal(error.status, status)
      assert.equal(error.retryAfter, wait)
      assert.ok(!error.stack.includes(key))
      return true
    })
  }
  assert.equal(fake.mock.callCount(), 5)
})

test('generic API calls preserve metadata, encode fields and protect writes', async t => {
  const fake = t.mock.method(globalThis, 'fetch', async () => Response.json({ data: [], total: 0 }, { status: 201 }))
  for (const [method, path] of [['POST', 'sandbox/customers'], ['PATCH', 'sandbox/customers/4']]) {
    await client.callApi(method, path, {}, { name: 'Example' }, 'customer-041')
    const [url, options] = fake.mock.calls.at(-1).arguments
    assert.equal(url, base + path)
    assert.equal(options.method, method)
    assert.equal(options.headers['Idempotency-Key'], 'customer-041')
    assert.deepEqual(JSON.parse(options.body), { name: 'Example' })
  }
  fake.mock.mockImplementation(async () => Response.json({ data: [], total: 0 }))
  assert.equal((await client.callApi('GET', 'categories', { fields: 'id,name', page: 2 })).total, 0)
  assert.equal(fake.mock.calls.at(-1).arguments[0], base + 'categories?fields=id%2Cname&page=2')
  for (const args of [['GET', '../products'], ['GET', 'https://example.com'], ['POST', 'customers', {}, {}],
    ['PATCH', 'customers/4', {}, {}, 'example1\nheader: bad']]) await assert.rejects(client.callApi(...args))
  assert.equal(fake.mock.calls.length, 3)
})
