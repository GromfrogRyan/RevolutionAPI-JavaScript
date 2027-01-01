import { Buffer } from 'node:buffer'

const base = 'https://api.revolutionpos.co.uk/v1/'
const isObject = value => value !== null && typeof value === 'object'
const eventField = value => typeof value === 'string' && /^[A-Za-z0-9_.:-]{1,80}$/.test(value)

// HQ decodes the complete event at depth 24. The event envelope occupies one level.
function validEventValue(value, depth = 1) {
  if (typeof value === 'string') return value.isWellFormed()
  if (!isObject(value)) return true
  if (depth > 22) return false
  return Object.entries(value).every(([key, child]) => key.isWellFormed() && validEventValue(child, depth + 1))
}

export class RevolutionError extends Error {
  constructor(message, status = null, retryAfter = null) {
    super(message)
    this.name = 'RevolutionError'
    this.status = status
    this.retryAfter = retryAfter
  }
}

export class Client {
  #key
  #timeoutMs

  constructor(key, { timeoutMs = 10000 } = {}) {
    if (key !== undefined && (typeof key !== 'string' || !/^[!-~]+$/.test(key))) {
      throw new TypeError('Expected a non-empty shop key without whitespace.')
    }
    if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 2147483647) {
      throw new RangeError('Expected a positive timeout in milliseconds up to 2147483647.')
    }
    this.#key = key
    this.#timeoutMs = timeoutMs
  }

  async getStatus() {
    const result = await this.#request('status')
    if (result.service !== 'RevolutionAPI' || result.version !== 1) {
      throw new RevolutionError('Unexpected service status.')
    }
    return result
  }

  listProducts(page = 1, filters = {}) { return this.#list('products', page, filters) }
  getProduct(id) { return this.#get('products', id) }

  listSales(page = 1, filters = {}) { return this.#list('sales', page, filters) }
  getSale(id) { return this.#get('sales', id) }

  listTransactions(page = 1, filters = {}) { return this.#list('transactions', page, filters) }
  getTransaction(id) { return this.#get('transactions', id) }

  listRecipes(page = 1, filters = {}) { return this.#list('recipes', page, filters) }
  getRecipe(id) { return this.#get('recipes', id) }

  listCustomers(page = 1, filters = {}) { return this.#list('customers', page, filters) }
  getCustomer(id) { return this.#get('customers', id) }

  listStockLevels(page = 1, filters = {}) { return this.#list('stock', page, filters) }
  getStockLevel(productId) { return this.#get('stock', productId) }

  listOrders(page = 1, filters = {}) { return this.#list('orders', page, filters) }
  getOrder(id) { return this.#get('orders', id) }

  listPromotions(page = 1, filters = {}) { return this.#list('promotions', page, filters) }
  getPromotion(id) { return this.#get('promotions', id) }

  async #get(resource, id) {
    if (!Number.isSafeInteger(id) || id < 1) throw new RangeError('ID must be a positive safe integer.')
    const result = await this.#request(resource + '/' + id)
    if (!isObject(result.data) || Array.isArray(result.data) ||
        ((resource === 'products' || resource === 'stock') && result.version !== null && !Number.isInteger(result.version))) {
      throw new RevolutionError('Unexpected record format.')
    }
    return result
  }

  async #list(resource, page, filters) {
    if (!Number.isInteger(page) || page < 1 || page > 100000) {
      throw new RangeError('Page must be an integer from 1 to 100000.')
    }
    if (!isObject(filters) || ![Object.prototype, null].includes(Object.getPrototypeOf(filters))) {
      throw new TypeError('Filters must be a plain object.')
    }
    const query = ['page=' + page]
    for (const [name, value] of Object.entries(filters)) {
      if (name === 'page' || !/^[a-z][a-z0-9_]*$/.test(name) ||
          !((typeof value === 'string' && value.isWellFormed()) || typeof value === 'boolean' || Number.isSafeInteger(value))) {
        throw new TypeError('Use named filters with text, integer or boolean values. Pass page separately.')
      }
      const encoded = encodeURIComponent(typeof value === 'boolean' ? Number(value) : value)
        .replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase())
      query.push(name + '=' + encoded)
    }
    const result = await this.#request(resource + '?' + query.join('&'))
    if (result.page !== page || typeof result.more !== 'boolean' ||
        !Array.isArray(result.data) || result.data.length > 50 ||
        ((resource === 'products' || resource === 'stock') && result.version !== null && !Number.isInteger(result.version))) {
      throw new RevolutionError('Unexpected page format.')
    }
    return result
  }

  async submitEvent(id, type, data) {
    if (!eventField(id) || !eventField(type) || !isObject(data)) {
      throw new TypeError('Expected a valid event ID, type and data object or array.')
    }
    let body
    try {
      body = JSON.stringify({ id, type, data }, (_, value) => {
        if ((typeof value === 'number' && !Number.isFinite(value)) ||
            ['function', 'symbol', 'undefined'].includes(typeof value)) {
          throw new TypeError()
        }
        return value
      })
    } catch {
      throw new TypeError('Event data must be valid JSON.')
    }
    if (Buffer.byteLength(body) > 16384) throw new RangeError('Event exceeds the 16384-byte request limit.')
    const payload = JSON.parse(body).data
    if (!isObject(payload) || !validEventValue(payload)) {
      throw new TypeError('Expected valid Unicode in a JSON object or array up to 22 levels deep.')
    }
    const result = await this.#request('webhooks', body)
    if (result.status !== 'received' && result.status !== 'duplicate') {
      throw new RevolutionError('Unexpected event acknowledgement.')
    }
    return result
  }

  async #request(path, body) {
    const headers = { Accept: 'application/json' }
    if (path !== 'status') {
      if (!this.#key) throw new TypeError('A shop key is required.')
      headers.Authorization = 'Bearer ' + this.#key
    }
    if (body) headers['Content-Type'] = 'application/json'

    let response
    try {
      response = await fetch(base + path, {
        method: body ? 'POST' : 'GET',
        headers, body, redirect: 'manual', signal: AbortSignal.timeout(this.#timeoutMs)
      })
    } catch {
      throw new RevolutionError('RevolutionAPI request failed or timed out.')
    }
    if (response.status !== 200 && !(body && response.status === 202)) {
      const wait = response.headers.get('retry-after')
      const seconds = /^[0-9]+$/.test(wait) ? Number(wait) : null
      await response.body?.cancel().catch(() => {})
      throw new RevolutionError('RevolutionAPI returned HTTP ' + response.status, response.status,
        Number.isSafeInteger(seconds) && seconds > 0 ? seconds : null)
    }
    let result
    try {
      result = await response.json()
    } catch {
      throw new RevolutionError('Could not read RevolutionAPI JSON response.', response.status)
    }
    if (!isObject(result) || Array.isArray(result)) throw new RevolutionError('Unexpected response.')
    return result
  }
}
