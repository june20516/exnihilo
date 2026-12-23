import { AD_EFFECT_MAX_PICKS, TOLERANCE_COUNT } from '@/content/balance'
import type { CameraDef, StaffDef } from '@/content/types'
import type { Cast, CastMember } from './cast'
import { usesTolerance, type Director } from './director'
import type { BroadcastInput } from './engineTypes'

interface InputValidationDeps {
  cast: Cast
  staff: ReadonlyMap<string, StaffDef>
  director: Director
  cameras: ReadonlyMap<string, CameraDef>
  /** 아직 투입하지 않은 대기 출연자 수 */
  benchLeft: number
}

/**
 * 이 입력 앞에서 이미 이탈했는지. 이전 스텝에 이탈했거나, 같은 묶음의 앞선 지시까지 더해
 * 내성을 넘는 지시를 받았으면(그 지시가 이탈을 부른다) 이탈한 것이다.
 */
function isGoneBeforeInput(
  member: CastMember,
  directedInBatch: ReadonlyMap<string, number>,
  director: Director,
): boolean {
  const id = member.def.id
  const usedBefore = director.directivesUsed(id) + (directedInBatch.get(id) ?? 0)
  return member.walkedOut || usedBefore > TOLERANCE_COUNT[member.def.tolerance]
}

/** 이 지시가 쓰는 내성을 묶음 안의 사용량에 더한다(달래기는 쓰지 않는다). */
function countTolerance(
  directedInBatch: Map<string, number>,
  member: CastMember,
  directiveId: string,
): void {
  const directive = member.def.directives.find(({ id }) => id === directiveId)
  if (directive === undefined || !usesTolerance(directive)) return
  const { id } = member.def
  directedInBatch.set(id, (directedInBatch.get(id) ?? 0) + 1)
}

/**
 * Ruling 35: 입력 묶음에서 이미 이탈한(또는 같은 묶음의 앞선 지시로 이탈할) 출연자를 가리키는
 * direct와 track을 뺀다. validateInputs와 같은 기준(isGoneBeforeInput)이라 남은 묶음은 이 이유로
 * throw하지 않는다. 무대에 없는 id처럼 다른 이유로 틀린 입력은 그대로 두어 검증이 잡게 한다.
 */
export function dropGoneActorInputs(
  inputs: readonly BroadcastInput[],
  deps: Pick<InputValidationDeps, 'cast' | 'director'>,
): BroadcastInput[] {
  const directed = new Map<string, number>()
  return inputs.filter((input) => {
    if (input.type !== 'direct' && input.type !== 'track') return true
    const member = deps.cast.get(input.actorId)
    if (member === undefined) return true
    if (isGoneBeforeInput(member, directed, deps.director)) return false
    if (input.type === 'direct') countTolerance(directed, member, input.directiveId)
    return true
  })
}

/**
 * Ruling 20: 입력 묶음 전체를 적용 전에 검증한다. 하나라도 틀리면 throw하므로
 * 엔진은 아무것도 바꾸지 않은 채로 남는다. 같은 묶음 안에서 앞선 지시로 이탈하거나
 * 광고를 쓰는 것도 센다.
 */
export function validateInputs(inputs: readonly BroadcastInput[], deps: InputValidationDeps): void {
  const directed = new Map<string, number>()
  let adsTaken = 0
  for (const input of inputs) {
    switch (input.type) {
      case 'switch':
        if (!deps.cameras.has(input.cameraId)) {
          throw new Error(`알 수 없는 카메라입니다: ${input.cameraId}`)
        }
        break
      case 'direct': {
        // 지금 무대에 있는 출연자만 받는다. 같은 묶음의 광고 setup으로 들어올 대기 출연자에게
        // 내리는 지시도 여기서 거부한다(검증을 적용 전에 한 번에 끝내 원자성을 지키기 위함).
        // 그 출연자는 재개 뒤 스텝부터 지시를 받는다(광고 스텝도 번호를 하나 쓰므로 묶음이 갈린다, Ruling 36).
        const member = deps.cast.get(input.actorId)
        if (member === undefined) throw new Error(`무대에 없는 출연자입니다: ${input.actorId}`)
        if (!member.def.directives.some(({ id }) => id === input.directiveId)) {
          throw new Error(`출연자 ${input.actorId}에게 없는 지시입니다: ${input.directiveId}`)
        }
        if (isGoneBeforeInput(member, directed, deps.director)) {
          throw new Error(`이미 이탈한 출연자에게 지시했습니다: ${input.actorId}`)
        }
        countTolerance(directed, member, input.directiveId)
        break
      }
      case 'track': {
        const camera = deps.cameras.get(input.cameraId)
        if (camera === undefined) throw new Error(`알 수 없는 카메라입니다: ${input.cameraId}`)
        if (camera.tracking !== true) throw new Error(`추적 카메라가 아닙니다: ${input.cameraId}`)
        const member = deps.cast.get(input.actorId)
        if (member === undefined) throw new Error(`무대에 없는 출연자입니다: ${input.actorId}`)
        if (isGoneBeforeInput(member, directed, deps.director)) {
          throw new Error(`이탈한 출연자를 추적할 수 없습니다: ${input.actorId}`)
        }
        break
      }
      case 'directStaff': {
        const member = deps.staff.get(input.staffId)
        if (member === undefined) throw new Error(`알 수 없는 스태프입니다: ${input.staffId}`)
        if (!member.directives.some(({ id }) => id === input.directiveId)) {
          throw new Error(`스태프 ${input.staffId}에게 없는 지시입니다: ${input.directiveId}`)
        }
        break
      }
      case 'ad': {
        const { effects } = input
        if (effects.length < 1 || effects.length > AD_EFFECT_MAX_PICKS) {
          throw new Error(`광고 효과는 1~${AD_EFFECT_MAX_PICKS}개를 골라야 합니다: ${effects.length}개`)
        }
        if (new Set(effects).size !== effects.length) {
          throw new Error(`같은 광고 효과를 두 번 고를 수 없습니다: ${effects.join(', ')}`)
        }
        adsTaken += 1
        if (adsTaken > deps.director.adsLeft) throw new Error('남은 광고가 없습니다.')
        // Ruling 21: 대기 출연자가 없으면 외적 세팅을 고를 수 없다.
        if (effects.includes('setup') && deps.benchLeft === 0) {
          throw new Error('투입할 대기 출연자가 없습니다.')
        }
        break
      }
    }
  }
}
