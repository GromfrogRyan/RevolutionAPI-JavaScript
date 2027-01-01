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
  const receipt: 'received' | 'duplicate' = (await api.submitEvent('example', 'stock.checked', { count: 4 })).status
  const delay: number | null = new RevolutionError('Example', 429, 45).retryAfter
  // @ts-expect-error Pages are numeric.
  await api.listRecipes('2')
  // @ts-expect-error Events require structured JSON.
  await api.submitEvent('x', 'y', null)
}
