import product from '../product.json'

/** The only place the product name is defined is product.json. */
export const productName: string = product.name

/** The company that makes the app. Never shown on a venue's branded pages. */
export const developerName: string = product.developer

export * from './access'
export * from './dates'
export * from './measure'
export * from './setup'
export * from './guests'
export * from './invitation'
export * from './venue-details'
export * from './replies'
export * from './layout'
export * from './plan'
export * from './final'
export * from './costs'
export * from './supplies'
export * from './dashboard'
export * from './feedback'
export * from './privacy'
export * from './reports'
