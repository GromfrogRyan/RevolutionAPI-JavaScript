export interface Product {
  id: number
  name: string
  price_pence: number
  sku?: string
  revision?: number
  barcode?: string
  classification?: string | null
  vat_basis_points?: number
}

export interface SaleLine {
  id: number
  reference: string | null
  sold_at: string | null
  sku: string
  name: string
  quantity: number
  gross_pence: number
  net_pence: number | null
}

export interface Transaction {
  id: number
  reference: string | null
  total_pence: number
  created_at: string | null
  method: string
  tip_pence: number
  state: 'paid'
}

export interface Ingredient {
  recipe_id: number
  name: string
  quantity: string | number
  unit: string
}

export interface Customer {
  id: number
  name: string
  email: string | null
  phone: string | null
  updated_at: string | null
}

export interface StockLevel {
  product_id: number
  sku: string | null
  name: string
  tracked: boolean
  available_units: number | null
  minimum_units: number
  out_of_stock: boolean
}

export interface OrderItem {
  product_id: number | null
  name: string | null
  quantity: number | null
}

export interface Order {
  id: number
  reference: string | null
  source: string
  state: string
  customer_id: number | null
  total_pence: number
  created_at: string | null
  updated_at: string | null
  items: OrderItem[]
}

export interface Promotion {
  id: number
  name: string
  kind: string
  value: number
  minimum: number
  product_id: number | null
  classification_id: number | null
  selling_option: string | null
  starts_on: string | null
  ends_on: string | null
  active: boolean
  in_effect: boolean
  updated_at: string | null
}

export interface Recipe {
  id: number
  name: string
  revision: number
  updated_at: string | null
  ingredients: Ingredient[]
}

export interface Page<T> {
  page: number
  more: boolean
  data: T[]
}

export interface ProductPage extends Page<Product> {
  version: number | null
}

export type JSONValue = string | number | boolean | null | JSONValue[] | { [key: string]: JSONValue }
export type EventData = JSONValue[] | { [key: string]: JSONValue }

export class RevolutionError extends Error {
  constructor(message: string, status?: number | null, retryAfter?: number | null)
  readonly status: number | null
  readonly retryAfter: number | null
}

export class Client {
  constructor(key?: string, options?: { timeoutMs?: number })
  getStatus(): Promise<{ service: 'RevolutionAPI', version: 1 }>
  listProducts(page?: number): Promise<ProductPage>
  listSales(page?: number): Promise<Page<SaleLine>>
  listTransactions(page?: number): Promise<Page<Transaction>>
  listRecipes(page?: number): Promise<Page<Recipe>>
  listCustomers(page?: number): Promise<Page<Customer>>
  listStockLevels(page?: number): Promise<Page<StockLevel>>
  listOrders(page?: number): Promise<Page<Order>>
  listPromotions(page?: number): Promise<Page<Promotion>>
  submitEvent(id: string, type: string, data: EventData): Promise<{ status: 'received' | 'duplicate' }>
}
