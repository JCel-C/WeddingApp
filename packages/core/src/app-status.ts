import { z } from 'zod'

/** Row used only to prove that each app can read the database. */
export const appStatusSchema = z.object({ message: z.string().min(1) })

export type AppStatus = z.infer<typeof appStatusSchema>
