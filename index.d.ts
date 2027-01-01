export interface Product {
  id: number
  name: string
  sku?: string
  revision?: number
  barcode?: string
  classification?: string | null
  price_pence: number
  vat_basis_points?: number
  description?: string | null
  classification_id?: number | null
  vat_group_id?: number | null
  channels?: string[]
  selling_options?: SellingOption[]
  modifiers?: ProductModifier[]
  photo_ids?: number[]
  bundle_photo_id?: number | null
  contains_allergens?: string | null
  cross_contact?: string | null
  contains_codes?: string[] | null
  may_contain_codes?: string[] | null
}

export interface SellingOption {
  code?: string
  type?: string
  label?: string
  units?: number
  price_pence?: number
  scan_code?: string | null
}

export interface ProductModifier {
  id?: string
  name?: string
  kind?: string
  component?: string | null
  charge_pence?: number
  allergens?: string[]
  choice?: ModifierChoice
  default?: boolean
}

export interface ModifierChoice {
  name?: string
  min?: number
  max?: number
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
  order_id?: number
  product_id?: number | null
  classification?: string | null
  selling_unit?: string | null
  total_units?: number
  vat_basis_points?: number | null
  source?: string
}

export interface Transaction {
  id: number
  reference: string | null
  total_pence: number
  created_at: string | null
  method: string
  tip_pence: number
  state: 'paid'
  source?: string
  amount_pence?: number
  received_pence?: number | null
  cash_pence?: number | null
  card_pence?: number | null
  updated_at?: string | null
}

export interface Ingredient {
  recipe_id: number
  name: string
  quantity: number | string
  unit: string
  ingredient_id?: number
  position?: number
}

export interface Recipe {
  id: number
  name: string
  revision: number
  updated_at: string | null
  ingredients: Ingredient[]
  created_at?: string | null
  method?: string | null
  yield_units?: number | null
}

export interface Customer {
  id: number
  name: string
  email: string | null
  phone: string | null
  updated_at: string | null
  created_at?: string | null
}

export interface StockLevel {
  product_id: number
  sku: string | null
  name: string
  tracked: boolean
  available_units: number | null
  minimum_units: number
  out_of_stock: boolean
  barcode?: string | null
  classification?: string | null
  classification_id?: number | null
  low_stock?: boolean
  low_stock_threshold?: number
}

export interface OrderItem {
  product_id: number | null
  name: string | null
  quantity: number | null
  sku?: string | null
  price_pence?: number | null
  line_pence?: number | null
  total_units?: number | null
  selling_unit?: string | null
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
  catalogue_release_id?: number | null
  item_count?: number
}

export interface Promotion {
  id: number
  name: string
  kind: 'percent' | 'fixed' | 'bundle'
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
  created_at?: string | null
  show_on_menu?: boolean
  show_on_signage?: boolean
  show_on_media?: boolean
  show_on_shelf?: boolean
}

export interface Page<T> {
  page: number
  more: boolean
  data: T[]
}

export interface ProductPage extends Page<Product> {
  version: number | null
}

export interface StockPage extends Page<StockLevel> {
  version: number | null
}

export interface RecordResponse<T> {
  data: T
}

export interface CatalogueRecord<T> extends RecordResponse<T> {
  version: number | null
}

export interface Filters {
  page?: never
  per_page?: number
  id?: number
}

export interface ProductFilters extends Filters {
  q?: string
  sku?: string
  barcode?: string
  classification?: string
  classification_id?: number
  channel?: string
  min_price_pence?: number
  max_price_pence?: number
}

export interface StockLevelFilters extends Filters {
  q?: string
  sku?: string
  barcode?: string
  classification?: string
  classification_id?: number
  tracked?: boolean
  out_of_stock?: boolean
  low_stock?: boolean
  min_available_units?: number
  max_available_units?: number
}

export interface SaleFilters extends Filters {
  q?: string
  reference?: string
  sku?: string
  order_id?: number
  product_id?: number
  source?: string
  from?: string
  to?: string
  min_gross_pence?: number
  max_gross_pence?: number
}

export interface TransactionFilters extends Filters {
  reference?: string
  method?: string
  source?: string
  from?: string
  to?: string
  min_total_pence?: number
  max_total_pence?: number
}

export interface RecipeFilters extends Filters {
  q?: string
  ingredient_id?: number
  from?: string
  to?: string
}

export interface CustomerFilters extends Filters {
  q?: string
  from?: string
  to?: string
}

export interface OrderFilters extends Filters {
  reference?: string
  customer_id?: number
  state?: string
  source?: string
  from?: string
  to?: string
  min_total_pence?: number
  max_total_pence?: number
}

export interface PromotionFilters extends Filters {
  q?: string
  kind?: string
  active?: boolean
  in_effect?: boolean
  product_id?: number
  classification_id?: number
  from?: string
  to?: string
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
  listProducts(page?: number, filters?: ProductFilters): Promise<ProductPage>
  getProduct(id: number): Promise<CatalogueRecord<Product>>
  listStockLevels(page?: number, filters?: StockLevelFilters): Promise<StockPage>
  getStockLevel(productId: number): Promise<CatalogueRecord<StockLevel>>
  listSales(page?: number, filters?: SaleFilters): Promise<Page<SaleLine>>
  getSale(id: number): Promise<RecordResponse<SaleLine>>
  listTransactions(page?: number, filters?: TransactionFilters): Promise<Page<Transaction>>
  getTransaction(id: number): Promise<RecordResponse<Transaction>>
  listRecipes(page?: number, filters?: RecipeFilters): Promise<Page<Recipe>>
  getRecipe(id: number): Promise<RecordResponse<Recipe>>
  listCustomers(page?: number, filters?: CustomerFilters): Promise<Page<Customer>>
  getCustomer(id: number): Promise<RecordResponse<Customer>>
  listOrders(page?: number, filters?: OrderFilters): Promise<Page<Order>>
  getOrder(id: number): Promise<RecordResponse<Order>>
  listPromotions(page?: number, filters?: PromotionFilters): Promise<Page<Promotion>>
  getPromotion(id: number): Promise<RecordResponse<Promotion>>
  callApi(method: 'GET', resource: string, query?: Record<string, string | number | boolean>): Promise<Record<string, JSONValue>>
  callApi(method: 'POST' | 'PATCH', resource: string, query: Record<string, string | number | boolean>, body: Record<string, JSONValue>, idempotencyKey?: string): Promise<Record<string, JSONValue>>
  submitEvent(id: string, type: string, data: EventData): Promise<{ status: 'received' | 'duplicate' }>
}
