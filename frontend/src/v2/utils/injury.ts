/**
 * Short injury reasons for the box score and injury report. The NBA feed's descriptions are free
 * text ("Right ACL Repair / Surgery", "Left Knee/ Injury Recovery ", "Low Back Stress Reaction"),
 * but nearly all are side + body part + condition, so they reduce to the same short form:
 * "R ACL surgery", "L knee", "back stress reaction". Anything that doesn't fit is kept as written.
 */

const SIDES: [RegExp, string][] = [
  [/^left\b/i, 'L'],
  [/^right\b/i, 'R'],
  [/^bilateral\b/i, 'both'],
]

/** Body parts, most specific first: an ACL is named, a meniscus is the knee. */
const PARTS: [RegExp, string][] = [
  [/\bacl\b/i, 'ACL'],
  [/\bmcl\b/i, 'MCL'],
  [/achilles/i, 'Achilles'],
  [/hamstring/i, 'hamstring'],
  [/\bcalf\b/i, 'calf'],
  [/adductor|groin/i, 'groin'],
  [/quadricep/i, 'quad'],
  [/meniscus|patell|knee/i, 'knee'],
  [/hip|pelvi|pubalgia/i, 'hip'],
  [/back|lumbar|spine|sciatica/i, 'back'],
  [/neck|cervical/i, 'neck'],
  [/shoulder|rotator/i, 'shoulder'],
  [/oblique|abdomin/i, 'oblique'],
  [/thumb|finger|metacarpal|hand/i, 'hand'],
  [/wrist/i, 'wrist'],
  [/elbow/i, 'elbow'],
  [/shin|tibia\b/i, 'shin'],
  [/\btoe\b/i, 'toe'],
  [/heel/i, 'heel'],
  [/foot|metatarsal|plantar/i, 'foot'],
  [/ankle|tibialis/i, 'ankle'],
  [/orbital|eye/i, 'eye'],
]

/** Conditions, most serious first; "management" and "recovery" add nothing, so they drop. */
const CONDITIONS: [RegExp, string][] = [
  [/surg|repair|arthroscop/i, 'surgery'],
  [/fracture/i, 'fracture'],
  [/tear|torn|rupture/i, 'tear'],
  [/stress reaction/i, 'stress reaction'],
  [/sprain/i, 'sprain'],
  [/strain/i, 'strain'],
  [/subluxation|dislocat/i, 'dislocation'],
  [/tendin/i, 'tendinitis'],
  [/fasciitis/i, 'fasciitis'],
  [/contusion|bruise/i, 'bruise'],
  [/sore|tight|inflam|spasm|stiff|pain|edema|bursitis|impingement|synovitis/i, 'soreness'],
]

/** Reasons that aren't a body part, matched on the whole description. */
const OTHER: [RegExp, string][] = [
  [/illness|flu\b|gastro/i, 'Illness'],
  [/concussion/i, 'Concussion'],
]

/**
 * A short form of an inactive player's reason, or null when there's nothing to say: "Inactive" is
 * a healthy scratch. Two injuries keep the first and count the rest ("R hamstring strain +1").
 */
export function shortReason(reason: string | null | undefined): string | null {
  const raw = (reason ?? '').replace(/\s+/g, ' ').trim()
  if (!raw || /^inactive$/i.test(raw)) return null
  for (const [re, label] of OTHER) if (re.test(raw)) return label

  const [first, ...more] = raw.split(/,\s*/)
  const part = PARTS.find(([re]) => re.test(first!))?.[1]
  if (!part) return raw
  const side = SIDES.find(([re]) => re.test(first!))?.[1]
  const condition = CONDITIONS.find(([re]) => re.test(first!))?.[1]
  const short = [side, part, condition].filter(Boolean).join(' ')
  return more.length ? `${short} +${more.length}` : short
}
