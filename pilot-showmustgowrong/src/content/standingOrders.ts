import type { StandingOrderDef } from './types'

/** 큐시트에서 한 장 고르는 조건부 지시 카드(큐시트 spec 3.1). 방송에서 처음 조건이 맞을 때 한 번 발동한다 */
export const STANDING_ORDERS: StandingOrderDef[] = [
  {
    id: 'fallClose',
    label: '누가 넘어지면 → 그 사람을 클로즈업',
    when: { kind: 'fall' },
    cameraId: 'close',
    follow: true,
    line: '조건부 지시대로 카메라가 넘어진 {target:을} 잡는다',
  },
  {
    id: 'noiseAudience',
    label: '큰 소리가 나면 → 관객석',
    when: { kind: 'event', event: 'noise', min: 2, by: 'anyone' },
    cameraId: 'audienceCam',
    follow: false,
    line: '조건부 지시대로 큰 소리에 카메라가 관객석을 잡는다',
  },
  {
    id: 'angerWide',
    label: '누가 크게 화내면 → 무대 와이드',
    when: { kind: 'event', event: 'anger', min: 2, by: 'performer' },
    cameraId: 'wide',
    follow: false,
    line: '조건부 지시대로 화난 순간 카메라가 무대 전체를 잡는다',
  },
  {
    id: 'laughClose',
    label: '누가 크게 웃으면 → 그 사람을 클로즈업',
    when: { kind: 'event', event: 'laughter', min: 2, by: 'performer' },
    cameraId: 'close',
    follow: true,
    line: '조건부 지시대로 카메라가 크게 웃는 {target:을} 잡는다',
  },
  {
    id: 'silenceAudience',
    label: '정적이 길어지면 → 관객석',
    when: { kind: 'silence', min: 2 },
    cameraId: 'audienceCam',
    follow: false,
    line: '조건부 지시대로 정적이 길어지자 카메라가 관객석을 잡는다',
  },
]
