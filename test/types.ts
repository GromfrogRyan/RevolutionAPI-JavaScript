import { Client, RevolutionError, type Product, type Page, type Customer, type StockLevel, type Order, type Promotion, type Recipe, type SaleLine, type Transaction } from '@revolutionpos/api'

// Compile only. The function is never invoked.
async function checkTypes(api: Client) {
  const status: 1 = (await new Client().getStatus()).version
  const products = await api.listProducts(1)
  const version: number | null = products.version
  const first: Product | undefined = products.data[0]
  const sales: Page<SaleLine> = await api.listSales()
  const transactions: Page<Transaction> = await api.listTransactions()
  const recipes: Page<Recipe> = await api.listRecipes()
  const customers: Page<Customer> = await api.listCustomers()
  const stock: Page<StockLevel> = await api.listStockLevels()
  const orders: Page<Order> = await api.listOrders()
  const promotions: Page<Promotion> = await api.listPromotions()
  const product: Product = (await api.getProduct(42)).data
  const sale: SaleLine = (await api.getSale(42)).data
  const transaction: Transaction = (await api.getTransaction(42)).data
  const recipe: Recipe = (await api.getRecipe(42)).data
  const customer: Customer = (await api.getCustomer(42)).data
  const level: StockLevel = (await api.getStockLevel(42)).data
  const order: Order = (await api.getOrder(42)).data
  const promotion: Promotion = (await api.getPromotion(42)).data
  const productVersion: number | null = (await api.getProduct(42)).version
  const units: number | undefined = product.selling_options?.[0]?.units
  const maxChoices: number | undefined = product.modifiers?.[0]?.choice?.max
  const contains: string[] | null | undefined = product.contains_codes
  const low: boolean | undefined = level.low_stock
  const ingredient: number | undefined = recipe.ingredients[0]?.ingredient_id
  const orderLine: number | null | undefined = order.items[0]?.line_pence
  const signage: boolean | undefined = promotion.show_on_signage
  const source: string | undefined = sale.source
  const card: number | null | undefined = transaction.card_pence
  const customerCreated: string | null | undefined = customer.created_at
  const stockVersion: number | null = (await api.listStockLevels(1, { out_of_stock: true })).version
  await api.listProducts(1, { q: 'Tea', sku: 'TEA', classification_id: 12, min_price_pence: 0 })
  await api.callApi('GET', 'categories', { fields: 'id,name', page: 2 })
  await api.callApi('POST', 'sandbox/customers', {}, { name: 'Alice' }, 'customer-041')
  await api.callApi('PATCH', 'sandbox/customers/4', {}, { name: 'Alex' }, 'customer-042')
  // @ts-expect-error Unsupported verbs are rejected.
  await api.callApi('DELETE', 'customers/4')
  // @ts-expect-error Page must be passed separately.
  await api.listProducts(1, { page: 2 })
  // @ts-expect-error IDs are numeric.
  await api.getOrder('1')
  const receipt: 'received' | 'duplicate' = (await api.submitEvent('example', 'stock.checked', { count: 4 })).status
  const delay: number | null = new RevolutionError('Example', 429, 45).retryAfter
  // @ts-expect-error Pages are numeric.
  await api.listRecipes('2')
  // @ts-expect-error Events require structured JSON.
  await api.submitEvent('x', 'y', null)
}
