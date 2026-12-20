export const FRANCHISE_GST_PERCENT = 18

export function calculateFranchiseFee(fee: number | null) {
  if (fee === null) {
    return { franchise_fee: null, gst: null, total_franchise_fee: null }
  }
  if (!Number.isFinite(fee) || fee < 0) throw new Error('Franchise fee must be a valid non-negative amount.')

  // Round tax once in paise so the displayed amounts always add up to the stored total.
  const basePaise = Math.round(fee * 100)
  const gstPaise = Math.round((basePaise * FRANCHISE_GST_PERCENT) / 100)
  return {
    franchise_fee: basePaise / 100,
    gst: gstPaise / 100,
    total_franchise_fee: (basePaise + gstPaise) / 100,
  }
}
