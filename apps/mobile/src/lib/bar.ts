import { createContext, use } from 'react'

/** Whether the bar at the bottom shows, because it then keeps the space there. */
export const BarContext = createContext(false)
export const useHasBar = () => use(BarContext)
