import { menus } from '../../../../../../lib/records'
import { deleteRoute } from '../../../../../../lib/venue-api'

export const PUT = menus.replace
export const DELETE = deleteRoute('menu')
