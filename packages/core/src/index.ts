import product from '../product.json'

/** The only place the product name is defined is product.json. */
export const productName: string = product.name

export { appStatusSchema, type AppStatus } from './app-status'
