export const LITTLE_DREAMERS_BRAND = 'Little Dreamers at Cambridge'

// Existing records may still carry the shorter name until their next edit.
export function franchiseBrandName(brand?: string | null) {
  if (!brand) return ''
  return /^little\s+dreamers(?:\s+at\s+cambridge)?$/i.test(brand.trim()) ? LITTLE_DREAMERS_BRAND : brand
}

export const FRANCHISE_MODELS = [
  'PRESCHOOL (PLAYWAY)',
  'PRESCHOOL (MONTESSORI)',
  'FORMAL SCHOOL',
] as const

export const FRANCHISE_STATUSES = [
  { value: 'SIGNUP', label: 'Signup' },
  { value: 'WORK_IN_PROGRESS', label: 'Work in progress' },
  { value: 'OPERATIONAL', label: 'Operational' },
  { value: 'CLOSED', label: 'Closed' },
  { value: 'HOLD', label: 'Hold' },
] as const

export const INDIAN_STATES_AND_TERRITORIES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
] as const

export const FRANCHISE_PAYMENT_MODES = [
  { value: 'CASH', label: 'Cash' },
  { value: 'UPI', label: 'UPI' },
  { value: 'BANK_TRANSFER', label: 'Bank transfer' },
  { value: 'CHEQUE', label: 'Cheque' },
  { value: 'CARD', label: 'Card' },
  { value: 'OTHER', label: 'Other' },
] as const

export const FRANCHISE_KIT_COSTS = [
  { name: 'kit_cost_play_group', label: 'Play Group' },
  { name: 'kit_cost_nursery', label: 'Nursery' },
  { name: 'kit_cost_lower_kindergarten', label: 'Lower Kindergarten' },
  { name: 'kit_cost_upper_kindergarten', label: 'Upper Kindergarten' },
  { name: 'kit_cost_grade_1_to_5', label: '1st to 5th' },
  { name: 'kit_cost_grade_6_to_8', label: '6th to 8th' },
  { name: 'kit_cost_grade_9_to_12', label: '9th to 12th' },
] as const

export type FranchisePartner = {
  name: string
  number: string
  email: string
}
