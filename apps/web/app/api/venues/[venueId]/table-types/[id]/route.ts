import { tableTypes } from '../../../../../../lib/records'
import { deleteRoute } from '../../../../../../lib/venue-api'

export const PUT = tableTypes.replace
export const DELETE = deleteRoute('table_type')
