import { drawStatusStyles } from '../common/constants/uiStyles'
import { currency } from './format'

// Draw amounts arrive as decimal strings, e.g. "26000.00"; null shows as a dash
export const money = (value) =>
  value == null || value === ''
    ? '—'
    : Number(value).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 })

// Whole amounts without cents: $900, but $900.50
export const shortMoney = (value) => (Number.isInteger(Number(value)) ? currency.format(Number(value)) : money(value))

export const drawStatusLabel = (status) => drawStatusStyles[status]?.[0] ?? status
