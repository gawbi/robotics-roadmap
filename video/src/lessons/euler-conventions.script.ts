import type { VideoScript } from '../script.ts'

// Numbers follow lessons/euler-conventions/README.md: 12 axis orders (3 × 2 × 2), 24 readings; (180°, 30°, 45°): extrinsic tool z
// (−0.35, −0.35, −0.87), intrinsic (0.50, 0, −0.87), 107° apart; single-axis inputs equal; differences 3° (10, 10, 10), 12°
// (30, 20, 10), 76° (90, 30, 45), 107° (180, 30, 45), 163° (180, 45, 90); pairs Rz Ry Rx = xyz = ZYX, Rx Ry Rz = XYZ = zyx; Isaac Sim
// 6.2 euler_angles_to_quaternion extrinsic=True default; roll 180° flips tool y, z; (180°, 0°, 45°) tool x (0.71, 0.71, 0) vs
// (0.71, −0.71, 0), 90°; Lite6 joint6 −0.785 / +0.785 rad (experiment); yaw sweep at roll 180°, pitch 30°: extrinsic cone with 30°
// tilt, intrinsic only tool x turns, joint6 alone 1.047 rad (experiment); roll 170° vs −170°: 340 vs 20°; test (90°, 0°, 90°): tool
// z +x (extrinsic) or −y (intrinsic); Pose (x, y, z, w), Isaac Sim (w, x, y, z).

const S1 = '같은 숫자, 다른 자세'
const S2 = '같은 행렬이 되는 쌍'
const S3 = '뒤집힌 끝단과 관절'
const S4 = '비교와 판별'

export const script: VideoScript = {
  id: 'euler-conventions',
  title: 'Euler Angle Conventions',
  lessonUrl: 'https://gawbi.github.io/robotics-roadmap/#/p/euler-conventions',
  sections: [S1, S2, S3, S4],
  terms: [
    ['Euler Angle Conventions', '오일러 앵글 컨벤션스'],
    ['Euler angle', '오일러 앵글'],
    ['extrinsic', '익스트린식'],
    ['intrinsic', '인트린식'],
    ['quaternion', '쿼터니언'],
    ['Isaac Sim', '아이작 심'],
    ['SciPy', '사이파이'],
    ['slerp', '슬러프'],
    ['world', '월드'],
    ['roll', '롤'],
    ['pitch', '피치'],
    ['yaw', '요'],
    ['Lite6', '라이트 식스'],
    ['joint6', '조인트 식스'],
    ['rad', '라디안'],
    ['ROS 2', '로스 투'],
    ['Pose', '포즈'],
    ['SDK', '에스디케이'],
    ['False', '폴스'],
    ['Rx', '알 엑스'],
    ['Ry', '알 와이'],
    ['Rz', '알 지'],
    ['drive', '드라이브'],
  ],
  scenes: [
    {
      id: 'intro',
      seconds: 9,
      cues: [
        [0.4, 4.4, 'Euler Angle Conventions 는 roll, pitch, yaw 세 숫자를 어떤 규약으로 읽는지 다룹니다.'],
        [4.4, 8.7, '두 규약과 같은 행렬이 되는 쌍, 뒤집힌 끝단의 회전, 규약을 가려내는 시험을 봅니다.'],
      ],
    },
    {
      id: 'question',
      seconds: 11,
      cues: [
        [
          0.4,
          5.6,
          "roll 180°, pitch 30°, yaw 45° 를 SciPy 에 소문자 'xyz' 와 대문자 'XYZ' 로 넣으면, 두 자세가 107° 다릅니다.",
          'roll 180°, pitch 30°, yaw 45° 를 SciPy 에 소문자 엑스 와이 지와 대문자 엑스 와이 지로 넣으면, 두 자세가 107° 다릅니다.',
        ],
        [5.6, 10.6, '같은 세 숫자가 왜 다른 자세가 되고, 내 도구가 어느 쪽으로 읽는지는 어떻게 알 수 있을까요?'],
      ],
    },
    {
      id: 'conventions',
      seconds: 22,
      section: S1,
      cues: [
        [
          0.3,
          6.8,
          '세 번 도는 축의 순서는 이웃한 두 축이 달라야 해서, 3 × 2 × 2 = 12 가지입니다.',
          '세 번 도는 축의 순서는 이웃한 두 축이 달라야 해서, 3 곱하기 2 곱하기 2, 12 가지입니다.',
        ],
        [6.8, 14, '여기에 두 번째와 세 번째 축을 고정된 world 축으로 볼지, 끝단과 함께 도는 축으로 볼지가 남습니다.'],
        [14, 21.6, '고정된 축 기준이 extrinsic, 함께 도는 축 기준이 intrinsic 이라서, 세 숫자를 읽는 법은 24 가지입니다.'],
      ],
    },
    {
      id: 'ext-int',
      seconds: 34,
      section: S1,
      cues: [
        [0.3, 7, 'extrinsic 은 world x 로 roll, world y 로 pitch, world z 로 yaw 를 돌리고, 나중 회전이 왼쪽에 붙어 Rz Ry Rx 입니다.'],
        [7, 14, 'intrinsic 은 끝단 x 로 roll 한 뒤, 돌아간 끝단 y 로 pitch, 다시 돌아간 끝단 z 로 yaw 를 돌려서 Rx Ry Rz 입니다.'],
        [14, 20.5, '글자 순서는 같지만 곱하는 순서가 반대라서, 두 축 이상을 쓰면 다른 자세가 됩니다.'],
        [
          20.5,
          27.3,
          '끝단 z 는 extrinsic 에서 (−0.35, −0.35, −0.87), intrinsic 에서 (0.50, 0, −0.87) 로, 기운 방향이 다릅니다.',
          '끝단 지는 둘 다 수직에서 30° 기울었지만, 기운 방향이 서로 다릅니다.',
        ],
        [27.3, 33.6, '두 자세 사이 회전의 각도는 107° 입니다. 축 하나만 쓰는 입력이라면 두 규약이 같은 자세를 만듭니다.'],
      ],
    },
    {
      id: 'pause-ext',
      seconds: 24,
      section: S1,
      cues: [
        [0.3, 4.5, '멈추고 적어 보기. (0°, 45°, 0°) 와 (180°, 0°, 45°) 중에서 두 규약이 같은 자세가 되는 입력은 어느 것일까요?'],
        [16.5, 23.5, '(0°, 45°, 0°) 입니다. 축 하나만 쓰면 회전이 하나뿐이라 순서가 상관없고, (180°, 0°, 45°) 는 90° 다릅니다.'],
      ],
    },
    {
      id: 'small',
      seconds: 20,
      section: S2,
      cues: [
        [0.3, 6.8, '두 규약의 차이는 각도가 클수록 커집니다. (10°, 10°, 10°) 에서는 3°, (30°, 20°, 10°) 에서는 12° 뿐입니다.'],
        [6.8, 13.4, '(180°, 30°, 45°) 에서는 107°, (180°, 45°, 90°) 에서는 163° 까지 벌어집니다.'],
        [13.4, 19.6, '그래서 작은 각도로만 시험하면, 규약을 잘못 골라도 허용 오차에 묻혀 지나가기 쉽습니다.'],
      ],
    },
    {
      id: 'pairs',
      seconds: 27,
      section: S2,
      cues: [
        [0.3, 7, 'intrinsic 으로 Z, Y, X 축 순서로 yaw, pitch, roll 을 돌리면, 나중 회전이 오른쪽에 붙어 Rz Ry Rx 가 됩니다.'],
        [7, 13.4, 'extrinsic x, y, z 와 같은 행렬입니다. 축 순서를 뒤집고 두 규약을 맞바꾸면 같은 자세입니다.'],
        [
          13.4,
          20,
          "그래서 'ZYX' 라고만 적힌 문서는, intrinsic 인지 extrinsic 인지 알기 전에는 자세를 정할 수 없습니다.",
          '그래서 지 와이 엑스라고만 적힌 문서는, intrinsic 인지 extrinsic 인지 알기 전에는 자세를 정할 수 없습니다.',
        ],
        [
          20,
          26.6,
          'Isaac Sim 의 euler_angles_to_quaternion 은 기본값이 extrinsic 이고, False 면 Rx Ry Rz 라고 문서에 적혀 있습니다.',
          'Isaac Sim 의 오일러 앵글 투 quaternion 함수는 기본값이 extrinsic 이고, False 면 Rx Ry Rz 라고 문서에 적혀 있습니다.',
        ],
      ],
    },
    {
      id: 'flip',
      seconds: 30,
      section: S3,
      cues: [
        [0.3, 6.6, '물체를 위에서 집을 때는 끝단 z 가 아래를 향하게 roll 180° 를 줍니다. 그러면 끝단 y 와 z 가 뒤집힙니다.'],
        [6.6, 13.4, '이제 yaw 45° 를 줍니다. extrinsic 은 위를 향한 world z 둘레라서, 위에서 보면 반시계 방향으로 돕니다.'],
        [13.4, 20.4, 'intrinsic 은 아래를 향한 끝단 z 둘레라서, 같은 +45° 가 위에서 보면 시계 방향입니다. 두 자세는 90° 다릅니다.'],
        [20.4, 29.6, 'Isaac Sim 의 Lite6 에서 이 명령에 joint6 이 −0.785 rad 와 +0.785 rad 로, 같은 크기를 반대로 돌았습니다.'],
      ],
    },
    {
      id: 'sweep',
      seconds: 31,
      section: S3,
      cues: [
        [0.3, 7, '각도 하나만 바꿀 때, 행렬의 맨 왼쪽 각도는 world 축 둘레로, 맨 오른쪽 각도는 끝단 축 둘레로 돕니다.'],
        [7, 14, 'roll 180°, pitch 30° 에서 yaw 만 0° 에서 60° 로 바꾸면, extrinsic 의 끝단 z 는 30° 기운 채 원뿔을 그립니다.'],
        [14, 21, 'intrinsic 의 yaw 는 끝단 z 둘레라서, 끝단 z 는 제자리에 있고 끝단 x 만 돕니다.'],
        [21, 30.6, 'Lite6 의 joint6 축은 끝단 z 와 같아서, intrinsic 에서는 joint6 만 1.047 rad, 곧 60° 돌고 나머지 관절은 그대로였습니다.'],
      ],
    },
    {
      id: 'pause-sweep',
      seconds: 24,
      section: S3,
      cues: [
        [0.3, 4.5, '멈추고 적어 보기. extrinsic x, y, z 로 자세를 정했습니다. 끝단을 자기 x 축 둘레로만 돌리려면 어느 각도를 바꿀까요?'],
        [16.5, 23.5, 'roll 입니다. Rz Ry Rx 의 맨 오른쪽이라, roll 을 바꾸면 오른쪽 곱인 끝단 x 축 둘레 회전이 됩니다.'],
      ],
    },
    {
      id: 'wrap',
      seconds: 22,
      section: S4,
      cues: [
        [0.3, 7, 'roll 170° 와 −170° 는 숫자로 340 차이지만, 원 위에서는 20° 떨어진 이웃입니다.'],
        [7, 14, '그래서 두 자세의 차이는 각도 숫자를 빼지 않고, 두 자세 사이 회전의 각도로 잽니다.'],
        [14, 21.6, '두 자세 사이를 이을 때도 각도 숫자를 섞지 않고, quaternion 의 slerp 로 잇습니다.'],
      ],
    },
    {
      id: 'test',
      seconds: 31,
      section: S4,
      cues: [
        [0.3, 7, '문서가 없으면 시험 입력으로 가립니다. 축 하나짜리 입력은 두 규약이 같아서, 단위와 부호만 확인합니다.'],
        [
          7,
          14.5,
          '(90°, 0°, 90°) 를 넣고 끝단 z 를 봅니다. world +x 를 향하면 extrinsic, world −y 를 향하면 intrinsic 입니다.',
          '(90°, 0°, 90°) 를 넣고 끝단 z 를 봅니다. world 플러스 x 를 향하면 extrinsic, world 마이너스 y 를 향하면 intrinsic 입니다.',
        ],
        [14.5, 22, 'ROS 2 의 Pose 는 quaternion 을 (x, y, z, w) 순서로, Isaac Sim 의 함수는 (w, x, y, z) 순서로 주니 순서도 맞춥니다.'],
        [22, 30.6, '프로그램 사이에서는 quaternion 으로 주고받고, Euler angle 은 사람이 읽고 쓰는 자리에만 남깁니다.'],
      ],
    },
    {
      id: 'pause-test',
      seconds: 24,
      section: S4,
      cues: [
        [
          0.3,
          4.5,
          '멈추고 적어 보기. 문서가 없는 SDK 에 (90°, 0°, 90°) 를 넣었더니 끝단 z 가 world −y 를 향했습니다. SciPy 에는 어떤 축 문자열을 줄까요?',
          '멈추고 적어 보기. 문서가 없는 SDK 에 (90°, 0°, 90°) 를 넣었더니 끝단 z 가 world 마이너스 y 를 향했습니다. SciPy 에는 어떤 축 문자열을 줄까요?',
        ],
        [
          16.5,
          23.5,
          "대문자 'XYZ' 입니다. 끝단 z 가 (0, −1, 0) 이면 Rx Ry Rz, 곧 intrinsic 이기 때문입니다.",
          '대문자 엑스 와이 지입니다. 끝단 z 가 (0, −1, 0) 이면 Rx Ry Rz, 곧 intrinsic 이기 때문입니다.',
        ],
      ],
    },
    {
      id: 'answer',
      seconds: 13,
      cues: [
        [0.4, 6.6, '처음 물음의 답입니다. 소문자는 고정된 world 축의 Rz Ry Rx, 대문자는 함께 도는 끝단 축의 Rx Ry Rz 라서 107° 달랐습니다.'],
        [6.6, 12.6, '규약은 문서로 먼저 확인하고, 없으면 (90°, 0°, 90°) 처럼 두 축을 크게 쓰는 입력으로 가립니다.'],
      ],
    },
    {
      id: 'outro',
      seconds: 9,
      cues: [[0.4, 8.6, '다음 강의에서는 이 자세 명령을 시뮬레이터 속 로봇이 따라가도록, 로봇 모델과 충돌 모양과 관절 drive 를 설정합니다.']],
    },
  ],
}
