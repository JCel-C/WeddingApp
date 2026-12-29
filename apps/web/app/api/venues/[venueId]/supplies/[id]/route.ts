import { supplies } from '../../../../../../lib/records'
import { deleteRoute } from '../../../../../../lib/venue-api'

export const PUT = supplies.replace
export const DELETE = deleteRoute('supply')
