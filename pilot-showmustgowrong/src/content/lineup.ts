import { JUNE, MO, OKAFOR, PRIYA, REX } from './people'
import { castLineup } from './seats'
import type { EquipmentDef, PerformerDef, StaffDef } from './types'

/** 근처 소음 2 이상이면 담당 카메라를 휘두른다(엔진이 카메라 각도를 무작위로 바꾼다). */
const COWARD_CAMERA_OPERATOR: StaffDef = {
  id: 'cameraOperator',
  name: '겁쟁이 카메라 감독',
  shortName: '카메라 감독',
  role: '카메라 감독',
  tendency: '소음 2↑ 인지하면 놀라 카메라를 휘두름 → 잠시 뒤 스스로 기준 방향으로 복구',
  cameraId: 'close',
  reactions: [
    {
      trigger: { kind: 'noise', min: 2, scope: 'perceived' },
      action: { pose: 'panic', emits: [] },
    },
  ],
  directives: [
    {
      id: 'aimAudience',
      label: '관객석 비춰 주세요',
      expect: '카메라를 관객석으로 돌려 유지',
      aim: 'audience',
    },
    {
      id: 'calmDown',
      label: '침착하세요',
      expect: '카메라를 기준 방향(추적 중이면 대상)으로 되돌림',
      aim: 'default',
    },
  ],
}

const OVERHEATED_LIGHT: EquipmentDef = {
  id: 'overheatedLight',
  name: '과열된 조명',
  kind: 'hangingLight',
  // 조명의 position은 중심이다(Ruling 12). 두 번째와 세 번째 home spot(x 7, 10) 사이 무대 줄 위.
  // 아래면 2.3m: 서 있는 출연자(머리 1.7m)는 지나가고, 모의 바디슬램(leap 8, 머리가 약 2.9m까지
  // 오름)이나 날아간 출연자는 닿는다(Ruling 28).
  position: { x: 8.5, y: 2.5, z: 4 },
  breakAt: 2,
  onBreak: [
    { kind: 'impact', intensity: 3, target: 'none' },
    { kind: 'noise', intensity: 3, target: 'none' },
  ],
  // 두 home spot(x 7, 10)을 덮는다(각 1.5m 거리).
  darknessZone: { x: 8.5, z: 4, radius: 2 },
}

const COLLAPSING_SET_WALL: EquipmentDef = {
  id: 'setWall',
  name: '무너지는 세트 벽',
  kind: 'setWall',
  // 세트 벽의 position.y는 바닥면이다(Ruling 12). 무대 뒤쪽(z 2.5)에 x 12~15로 서서 앞쪽 카메라의
  // 시선을 가리지 않는다. 풀려나면 앞(+z)으로 쓰러져 네 번째 home spot(12.5, 4)을 덮친다.
  position: { x: 13.5, y: 0, z: 2.5 },
  breakAt: 2,
  onBreak: [
    { kind: 'impact', intensity: 3, target: 'none' },
    { kind: 'exposure', intensity: 1, target: 'none' },
  ],
}

export const STAFF: StaffDef[] = [COWARD_CAMERA_OPERATOR]
export const EQUIPMENT: EquipmentDef[] = [OVERHEATED_LIGHT, COLLAPSING_SET_WALL]

export interface Lineup {
  performers: PerformerDef[]
  bench: PerformerDef[]
  staff: StaffDef[]
  equipment: EquipmentDef[]
}

/** 테스트와 sim의 기준 출연진 */
export const LINEUP: Lineup = {
  ...castLineup({ host: REX, panel: PRIYA, guest: OKAFOR, challenger: MO }, [JUNE]),
  staff: STAFF,
  equipment: EQUIPMENT,
}

/** 준을 무대에 올린 라인업(L7): 도전자 자리에 준이 앉고 모는 대기석에 있다. 무입력 검증(living spec 7.1)용 */
export const JUNE_LINEUP: Lineup = {
  ...LINEUP,
  ...castLineup({ host: REX, panel: PRIYA, guest: OKAFOR, challenger: JUNE }, [MO]),
}
