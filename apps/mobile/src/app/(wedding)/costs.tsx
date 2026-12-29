import { formatPlainDate, formatRand, paymentMethodLabels, type CostItem } from '@repo/core'
import { useCallback } from 'react'
import { StyleSheet, View } from 'react-native'
import { readCosts } from '../../lib/data'
import { useLoad } from '../../lib/use-load'
import { useWedding } from '../../lib/wedding'
import { Card, Heading, Page, StaleNotice, Txt, Waiting } from '../../ui'

/** What the couple owes their venue. Only the venue can change it. */
export default function CostsScreen() {
  const { id, timeZone } = useWedding().wedding
  const loaded = useLoad(useCallback(() => readCosts({ id, timeZone }), [id, timeZone]), { live: true })
  if (!loaded.data) return <Waiting loaded={loaded} what="your costs" />
  const { costs, total, paid, owed, late } = loaded.data

  return (
    <Page>
      <StaleNotice loaded={loaded} />
      {costs.length === 0 ? (
        <Card>
          <Heading>No costs yet</Heading>
          <Txt>Your venue hasn’t added any costs.</Txt>
        </Card>
      ) : (
        <>
          <Card>
            <Heading>Overview</Heading>
            <Row label="Total" amount={total} />
            <Row label="Paid" amount={paid} />
            <Row label="Still owed" amount={owed} bold />
            {late > 0 && <Row label="Late" amount={late} late />}
          </Card>
          {costs.map((cost) => (
            <Card key={cost.id}>
              <Heading>{cost.description}</Heading>
              <Row label={cost.quantity > 1 ? `${cost.quantity} × ${formatRand(cost.unitPriceCents)}` : 'Price'} amount={cost.total} />
              <Status cost={cost} />
              {cost.payments.map((payment) => (
                <Txt key={payment.id} size={14} tone="mutedText">
                  {payment.cancelled === null ? 'Paid' : 'Cancelled payment:'} {formatRand(payment.amountCents)} on{' '}
                  {formatPlainDate(payment.paidOn)}, {paymentMethodLabels[payment.method].toLowerCase()}
                  {payment.reference !== '' && ` (${payment.reference})`}
                  {payment.cancelled !== null && `. ${payment.cancelled}`}
                </Txt>
              ))}
            </Card>
          ))}
          <Txt tone="mutedText">
            {owed > 0 ? 'Ask your venue how to pay. ' : ''}Your venue records payments here after it receives them. If
            something looks wrong, contact your venue.
          </Txt>
        </>
      )}
    </Page>
  )
}

function Status({ cost }: { cost: CostItem }) {
  if (cost.state === 'paid') return <Txt bold>Paid in full</Txt>
  const late = cost.state === 'late'
  return (
    <Txt bold tone={late ? 'error' : 'text'}>
      {formatRand(cost.owed)} {late ? 'late' : 'still owed'}
      {cost.dueDate !== null && `, due ${formatPlainDate(cost.dueDate)}`}
    </Txt>
  )
}

function Row({ label, amount, bold, late }: { label: string; amount: number; bold?: boolean; late?: boolean }) {
  const look = { bold: bold || late, tone: late ? ('error' as const) : ('text' as const) }
  return (
    <View accessible accessibilityLabel={`${label}: ${formatRand(amount)}`} style={styles.row}>
      <Txt {...look} style={styles.label}>
        {label}
      </Txt>
      <Txt {...look}>{formatRand(amount)}</Txt>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  label: { flex: 1 },
})
