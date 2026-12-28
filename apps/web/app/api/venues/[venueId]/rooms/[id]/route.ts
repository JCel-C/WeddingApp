import { rooms } from '../../../../../../lib/records'
import { deleteRoute } from '../../../../../../lib/venue-api'

export const PUT = rooms.replace
export const DELETE = deleteRoute('room')
