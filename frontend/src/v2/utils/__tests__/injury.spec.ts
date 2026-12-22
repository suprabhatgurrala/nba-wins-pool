import { describe, expect, it } from 'vitest'
import { shortReason } from '@/v2/utils/injury'

describe('shortReason', () => {
  it.each([
    ['Right Hamstring Strain', 'R hamstring strain'],
    ['Left Knee Injury Management', 'L knee'],
    ['Right ACL Repair / Surgery', 'R ACL surgery'],
    ['Left Knee/ Torn ACL/ MCL', 'L ACL tear'],
    ['Right Knee Arthroscopy ', 'R knee surgery'],
    ['Left 5th Metatarsal Fracture (Jones Fracture)', 'L foot fracture'],
    ['Low Back Stress Reaction', 'back stress reaction'],
    ['Bilateral Patellar Tendinopathy', 'both knee tendinitis'],
    ['Right Plantar Fasciitis', 'R foot fasciitis'],
    ['Right Hamstring Strain, Left Ankle Sprain', 'R hamstring strain +1'],
    ['Gastrointestinal Illness', 'Illness'],
    ['Not with team', 'Not with team'],
  ])('%s → %s', (raw, short) => expect(shortReason(raw)).toBe(short))

  it('treats a bare "Inactive" as no reason', () => {
    expect(shortReason('Inactive')).toBeNull()
    expect(shortReason(' ')).toBeNull()
    expect(shortReason(null)).toBeNull()
  })
})
