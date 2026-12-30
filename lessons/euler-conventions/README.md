---
id: euler-conventions
title: Euler Angle Conventions
branch: kinematics
requires: [transforms]
hours: 1.5
summary: 같은 roll, pitch, yaw 세 숫자가 라이브러리마다 다른 자세가 되는 이유. 축 순서 12 가지와 extrinsic, intrinsic, 같은 행렬이 되는 두 쌍, 끝단이 아래를 볼 때 뒤집히는 회전 방향, 각도 하나를 바꿀 때 움직이는 관절, 각도 되돌리기와 wrap, 시험 입력으로 규약 판별하기
papers: []
---

# Euler Angle Conventions

끝단을 바닥 쪽으로 향하게 하고 손목을 45° 돌린 자세를 만들려고 roll 180°, pitch 30°, yaw 45° 를 SciPy 의 `from_euler` 에 넣었다. 축 이름을
소문자 `'xyz'` 로 주었을 때와 대문자 `'XYZ'` 로 주었을 때 나오는 두 자세를 비교하면 107° 나 다르고(직접 계산), Isaac Sim 에서 Lite6 팔에 두
자세를 차례로 명령해 보면 끝단이 정말로 다른 쪽을 본다. 같은 세 숫자가 왜 다른 자세가 되고, 내가 쓰는 라이브러리나 로봇은 이 숫자를 어느
쪽으로 읽는지 어떻게 알 수 있을까?

roll, pitch, yaw 세 숫자가 자세 하나를 가리키려면, 어느 축을 어떤 순서로 돌리는지와 그 축이 고정된 축인지 물체와 함께 도는 축인지를 정한
**규약(convention)** 이 함께 있어야 한다. ROS 2 의 tf2 는 `setRPY` 를 "fixed axis RPY" 로 적어 두었고, SciPy 는 축 이름의 대소문자로 두 규약을
나눈다. 반면 UFactory 의 xArm Python SDK 는 roll, pitch, yaw 가 각각 X, Y, Z 축 회전이라고만 적고 순서와 기준 축은 적지 않았다.

## 학습 목표

- 같은 roll, pitch, yaw 를 extrinsic 과 intrinsic 이 어떤 행렬로 바꾸는지 곱하는 순서로 설명할 수 있다
- 두 규약이 같은 행렬이 되는 쌍과, 끝단이 아래를 보는 자세에서 두 규약의 회전 방향이 반대가 되는 이유를 설명할 수 있다
- 각도 하나만 바꿀 때 그 회전이 world 축 둘레인지 끝단 축 둘레인지 판단하고, 그에 따라 움직이는 관절이 달라지는 이유를 설명할 수 있다
- 시험 입력 하나로 라이브러리나 로봇의 규약을 판별하고, 두 자세를 각도 숫자 대신 회전 각도로 비교할 수 있다

## Euler angle 의 규약

자세를 각도 세 개로 적는 방법을 통틀어 **Euler angle** 이라고 한다. Euler angle 은 좌표축 하나를 중심으로 한 회전을 세 번 이어서 붙이는 방식이다.
[Rigid Transforms](../transforms/README.md) 에서 본 것처럼 3D rotation 은 순서를 바꾸면 결과가 달라지므로, 각도 세 개를 적을 때는 어느 축을
어떤 순서로 돌리는지를 함께 정해야 한다.

첫 회전의 축으로는 $x$, $y$, $z$ 가운데 하나를 고를 수 있다. 두 번째 축은 첫 축과 달라야 하는데, 같은 축으로 두 번 돌리면 각도를 더한
회전 한 번과 같아서 각도 하나가 쓸모없어지기 때문이다. 세 번째 축도 같은 이유로 두 번째 축과 달라야 한다. 그래서 축 순서의 가짓수는
$3 \times 2 \times 2 = 12$ 이다(직접 계산).

| 묶음 | 축 순서 | 특징 |
| --- | --- | --- |
| 세 축이 모두 다름 | xyz, xzy, yxz, yzx, zxy, zyx | roll, pitch, yaw 라는 이름이 붙는 쪽 |
| 첫 축과 셋째 축이 같음 | xyx, xzx, yxy, yzy, zxz, zyz | Eigen 문서의 예시 Z, X, Z 가 이 묶음 |

세 축이 모두 다른 여섯 가지는 **Tait-Bryan angle** 이라고 부르고, 첫 축과 셋째 축이 같은 여섯 가지는 **proper Euler angle** 이라고 부른다.
로봇 팔의 끝단 자세를 사람이 입력할 때는 대부분 Tait-Bryan angle 인 $x$, $y$, $z$ 축의 roll, pitch, yaw 를 쓰지만, Eigen 의 `eulerAngles`
문서는 proper Euler angle 인 Z, X, Z 순서를 예로 든다.

축 순서를 정해도, 두 번째 회전의 축을 처음 그 자리에 고정된 $y$ 축으로 볼지 첫 회전으로 함께 돌아간 물체의 $y$ 축으로 볼지는 따로 정해야 한다.
고정된 바깥 frame 의 축을 쓰는 쪽은 **extrinsic** 이라고 하고, 물체에 붙어 함께 도는 축을 쓰는 쪽은 **intrinsic** 이라고 한다. SciPy 문서는
extrinsic 을 "global frame of reference" 로 설명하고, intrinsic 을 "body centred frame of reference, which is attached to, and moves with,
the object under rotation" 으로 설명한다. 축 순서 12 가지마다 두 해석이 있으니 각도 세 개를 읽는 방법은 24 가지다.

SciPy 는 이 둘을 축 이름의 대소문자로 나눈다. `'xyz'` 처럼 소문자를 쓰면 extrinsic 이고 `'XYZ'` 처럼 대문자를 쓰면 intrinsic 이며, 한 번의
호출에서 둘을 섞을 수 없다. roll, pitch, yaw 라는 이름에는 각 각도가 어느 축의 회전인지만 담겨 있고, 순서와 기준 축은 담겨 있지 않다.

> **오해** roll, pitch, yaw 세 숫자를 알면 자세는 하나로 정해진다.
>
> **사실** 같은 $(180°, 30°, 45°)$ 도 extrinsic $x \to y \to z$ 로 읽은 자세와 intrinsic $X \to Y \to Z$ 로 읽은 자세가 107° 다르다(직접 계산). 숫자와 함께 축 순서와 기준 축을 알아야 자세가 정해진다.

**확인 문제.** 축 순서 `zyz` 와 `zxy` 는 각각 Tait-Bryan 과 proper Euler 중 어느 묶음인가? `zzx` 는 왜 목록에 없는가?

<details><summary>답 보기</summary>

`zyz` 는 첫 축과 셋째 축이 같은 proper Euler 이고, `zxy` 는 세 축이 모두 다른 Tait-Bryan 이다. `zzx` 는 $z$ 축 회전을 두 번 이어서 하므로
두 각도를 더한 $z$ 축 회전 한 번과 같고, 독립인 각도가 둘뿐이라 자세를 모두 나타낼 수 없다.

</details>

## extrinsic 과 intrinsic

[Rigid Transforms](../transforms/README.md) 에서 같은 움직임도 왼쪽에 곱하면 고정된 world 축 기준이고 오른쪽에 곱하면 물체 자신의 축
기준이라는 것을 보았다. 두 규약의 차이는 이 규칙에서 바로 나온다.

extrinsic $x \to y \to z$ 는 world $x$ 축으로 roll 만큼 돌리고, world $y$ 축으로 pitch 만큼 돌린 뒤, world $z$ 축으로 yaw 만큼 돌린다. 모두
고정된 축 기준이라 나중 회전일수록 왼쪽에 붙는다. intrinsic $X \to Y \to Z$ 는 끝단 $X$ 축으로 roll 만큼 돌리고, 돌아간 끝단 $Y$ 축으로 pitch
만큼 돌린 뒤, 다시 돌아간 끝단 $Z$ 축으로 yaw 만큼 돌린다. 모두 물체 자신의 축 기준이라 나중 회전일수록 오른쪽에 붙는다.

$$
R_{\text{extrinsic}} = R_z(\text{yaw})\,R_y(\text{pitch})\,R_x(\text{roll}), \qquad
R_{\text{intrinsic}} = R_x(\text{roll})\,R_y(\text{pitch})\,R_z(\text{yaw})
$$

글자 순서는 둘 다 $x, y, z$ 인데 곱하는 순서가 정반대다. 3D rotation 은 순서를 바꾸면 결과가 달라지므로 두 행렬은 대개 다르다.
rotation matrix 의 열은 끝단 frame 의 축이 world 에서 가리키는 방향이라서, 첫 열은 끝단 $x$ 의 방향이고 셋째 열은 끝단 $z$ 의 방향이다. 서론의
roll 180°, pitch 30°, yaw 45° 를 넣으면 두 열은 아래와 같다.

| 규약 | 끝단 $x$ (첫 열) | 끝단 $z$ (셋째 열) |
| --- | --- | --- |
| extrinsic `'xyz'` | $(0.61, 0.61, -0.50)$ | $(-0.35, -0.35, -0.87)$ |
| intrinsic `'XYZ'` | $(0.61, -0.71, 0.35)$ | $(0.50, 0.00, -0.87)$ |

![같은 roll 180°, pitch 30°, yaw 45° 를 extrinsic 과 intrinsic 으로 읽은 끝단 자세. 끝단 z 가 (−0.35, −0.35, −0.87) 과 (0.50, 0.00, −0.87) 로 다르고, 두 자세는 107° 다르다](figures/same-numbers.svg)

두 자세가 얼마나 다른지는 한 자세에서 다른 자세로 가는 회전의 각도로 잰다. 두 자세의 rotation matrix 를 $R_1$, $R_2$ 라고 하면 $R_1^{\top} R_2$
가 그 회전이고, 이 회전을 axis-angle 로 바꾸면 각도가 107° 다(직접 계산). 끝단 $z$ 는 둘 다 수직에서 30° 기울었지만 기운 방향이 다르고, 손목이 돌아간 방향도 다르다.

두 규약의 자세 차이는 각도가 클수록 커진다. 축 하나만 쓰는 입력은 회전이 하나뿐이라 순서를 따질 것이 없어서, $(180°, 0°, 0°)$ 나
$(0°, 30°, 0°)$ 는 두 규약에서 같은 자세가 된다. 두 축 이상을 쓰면 아래처럼 벌어진다(모두 직접 계산).

| 입력 (roll, pitch, yaw) | 두 규약의 자세 차이 |
| --- | --- |
| $(10°, 10°, 10°)$ | 3° |
| $(30°, 20°, 10°)$ | 12° |
| $(90°, 30°, 45°)$ | 76° |
| $(180°, 30°, 45°)$ | 107° |
| $(180°, 45°, 90°)$ | 163° |

![같은 입력을 extrinsic 과 intrinsic 으로 읽은 두 자세의 차이. (10°, 10°, 10°) 에서 3°, (30°, 20°, 10°) 에서 12°, (90°, 30°, 45°) 에서 76°, (180°, 30°, 45°) 에서 107°, (180°, 45°, 90°) 에서 163°](figures/difference-grows.svg)

각도가 작을수록 회전 두 개를 어느 순서로 곱해도 결과가 비슷해서, 작은 각도에서는 차이도 작다. 그래서 규약을 잘못 고른 코드도
$(10°, 10°, 10°)$ 처럼 작은 값으로만 시험하면 3° 어긋날 뿐이라, 끝단 오차 허용 범위나 그리퍼의 기계적 여유에 묻혀 지나가기 쉽다. 어긋남은
끝단을 바닥으로 뒤집는 집기 자세처럼 roll 이 180° 근처인 자세에서야 눈에 띌 만큼 커진다.

> **오해** 작은 각도로 시험해서 자세가 맞으면 규약도 맞게 고른 것이다.
>
> **사실** $(10°, 10°, 10°)$ 에서는 규약을 바꿔도 3° 차이라 맞아 보이지만, 같은 코드가 $(180°, 30°, 45°)$ 에서는 107° 틀린다. 규약은 두 축 이상을 크게 쓰는 입력으로 시험한다.

Isaac Sim 6.2 의 Lite6 에 SciPy 의 축 이름만 바꾸어 $(180°, 30°, 45°)$ 를 명령하고 끝단을 측정했더니, 끝단 $z$ 는 extrinsic 에서
$(-0.36, -0.36, -0.86)$ 이었고 intrinsic 에서 $(0.50, 0.00, -0.87)$ 이었다(직접 실험). 측정한 자세는 위 표의 행렬과 0.51° 안에서 맞았고, 남은
차이는 관절 drive 의 추종 오차다.

<details><summary><b>심화: intrinsic 회전이 오른쪽에 붙는 이유</b></summary>

첫 회전 $R_1 = R_x(\text{roll})$ 이 끝난 뒤 물체의 $y$ 축은 world 에서 $R_1$ 의 둘째 열 방향이다. 이 축 둘레로 pitch 만큼 도는 회전을 world
기준으로 적으면 $R_1\,R_y(\text{pitch})\,R_1^{\top}$ 이다. 이 식은 먼저 $R_1^{\top}$ 로 물체 frame 으로 가서 그 frame 의 $y$ 축으로 돈 뒤 다시
$R_1$ 로 돌아오는 회전이다. 고정된 축 기준 회전은 왼쪽에 붙으므로 두 번째 회전까지의 결과는 아래와 같다.

$$
\big(R_1\,R_y(\text{pitch})\,R_1^{\top}\big)\,R_1 = R_1\,R_y(\text{pitch})
$$

$R_1^{\top} R_1 = I$ 라서 가운데가 사라지고 새 회전이 오른쪽에 붙는다. 세 번째 회전까지 같은 계산을 하면 결과는 $R_x(\text{roll})\,R_y(\text{pitch})\,R_z(\text{yaw})$ 가 된다.

| 단계 | world 기준으로 적은 회전 | 지금까지의 결과 |
| --- | --- | --- |
| 1 | $R_x(\text{roll})$ | $R_x$ |
| 2 | $R_x\,R_y\,R_x^{\top}$ | $R_x\,R_y$ |
| 3 | $(R_x R_y)\,R_z\,(R_x R_y)^{\top}$ | $R_x\,R_y\,R_z$ |

</details>

**확인 문제.** $(0°, 45°, 0°)$, $(30°, 0°, 0°)$, $(180°, 0°, 45°)$ 가운데 extrinsic 과 intrinsic 이 같은 자세가 되는 입력은 어느 것인가?

<details><summary>답 보기</summary>

$(0°, 45°, 0°)$ 와 $(30°, 0°, 0°)$ 다. 축 하나만 쓰면 회전이 하나뿐이라 곱하는 순서가 결과를 바꾸지 않는다. $(180°, 0°, 45°)$ 는 두 축을 써서
두 규약의 자세가 90° 다르다(직접 계산).

</details>

## 같은 행렬이 되는 두 쌍

extrinsic 과 intrinsic 이 같은 행렬이 되는 경우도 있다. intrinsic $Z \to Y \to X$ 로 yaw, pitch, roll 을 차례로 돌리면, 끝단 축
기준이라 나중 회전이 오른쪽에 붙어 extrinsic $x \to y \to z$ 와 같은 $R_z(\text{yaw})\,R_y(\text{pitch})\,R_x(\text{roll})$ 이 된다. 거꾸로
intrinsic $X \to Y \to Z$ 는 extrinsic $z \to y \to x$ 와 같은 $R_x\,R_y\,R_z$ 다.

| 행렬 | extrinsic 으로 읽으면 | intrinsic 으로 읽으면 |
| --- | --- | --- |
| $R_z(\text{yaw})\,R_y(\text{pitch})\,R_x(\text{roll})$ | $x \to y \to z$ (roll 먼저) | $Z \to Y \to X$ (yaw 먼저) |
| $R_x(\text{roll})\,R_y(\text{pitch})\,R_z(\text{yaw})$ | $z \to y \to x$ (yaw 먼저) | $X \to Y \to Z$ (roll 먼저) |

![extrinsic x → y → z 는 intrinsic Z → Y → X 와 같은 행렬 Rz Ry Rx 이고, intrinsic X → Y → Z 는 extrinsic z → y → x 와 같은 행렬 Rx Ry Rz 다](figures/equivalent-pairs.svg)

축 순서를 뒤집고 extrinsic 과 intrinsic 을 맞바꾸면 같은 자세다. 표 첫 줄의 행렬을 world 축 기준으로 읽으면 roll 부터 돌린 것이고,
끝단 축 기준으로 읽으면 yaw 부터 돌린 것이다. 한 장면을 두 자리에서 설명한 것과 같다.

이 쌍을 모르면 문서의 이름이 헷갈린다. 어떤 문서가 "ZYX Euler angle" 이라고만 적었다면, 그 각도를 intrinsic ZYX 로 읽으면 URDF 의 rpy 와 같은
행렬이 되고 extrinsic zyx 로 읽으면 SciPy 의 `'XYZ'` 와 같은 행렬이 된다. 글자 세 개만으로는 둘 중 어느 쪽인지 알 수 없다.

Isaac Sim 6.2 의 `euler_angles_to_quaternion` 문서에는 곱하는 순서가 직접 적혀 있어서 이런 모호함이 없다. 입력 순서는 규약과 관계없이 늘
[roll, pitch, yaw] 이고, 문서는 `extrinsic=True`(기본값)를 "Rz * Ry * Rx about fixed world axes" 로 설명하고 `False` 를 "Rx * Ry * Rz about
body-fixed axes" 로 설명한다. 그래서 `extrinsic=False` 는 SciPy 의 `'XYZ'` 와 같고, 기본값은 SciPy 의 `'xyz'` 나 tf2 의 `setRPY` 와 같다.

다른 규약으로 적힌 자세를 옮겨 올 때는 숫자의 자리만 바꾸어서는 안 된다. extrinsic $(180°, 30°, 45°)$ 와 같은 자세를 intrinsic $X \to Y \to Z$ 로
적으면 $(157.79°, -20.70°, -49.11°)$ 이다(직접 계산). 세 숫자가 모두 바뀌므로, 한 규약의 각도를 rotation matrix 나 quaternion 으로 바꾼 뒤 다른
규약의 각도로 되돌려야 한다.

**확인 문제.** Isaac Sim 의 `euler_angles_to_quaternion` 에 `extrinsic=False` 로 roll, pitch, yaw $(r, p, y)$ 를 넣은 결과는 SciPy 의
`from_euler` 에 어떤 축 문자열과 어떤 각도 순서를 넣은 결과와 같은가? 같은 행렬을 extrinsic 으로 쓰려면 무엇을 넣어야 하는가?

<details><summary>답 보기</summary>

`extrinsic=False` 는 $R_x R_y R_z$ 이므로 SciPy 의 `'XYZ'` 에 $(r, p, y)$ 를 넣은 것과 같다. 같은 행렬을 extrinsic 으로 쓰려면 축 순서를 뒤집은
`'zyx'` 에 각도도 뒤집은 $(y, p, r)$ 을 넣는다.

</details>

## 끝단이 아래를 보는 자세

로봇이 물체를 위에서 집을 때는 그리퍼가 바닥을 향하도록 끝단 $z$ 를 아래로 둔다. 끝단 $x$ 를 world $x$ 에 맞춘 채 $z$ 를 아래로 뒤집으려면
roll 180° 가 필요해서, 집기 자세의 입력은 $(180°, \text{pitch}, \text{yaw})$ 꼴이 많다. 이 자세에서 두 규약의 차이가 가장 눈에 띈다.

roll 180° 로 $x$ 축 둘레를 반 바퀴 돌면 끝단 $x$ 는 그대로지만 끝단 $y$ 와 $z$ 는 world 의 반대쪽을 향한다.

| 끝단 축 | roll 0° 일 때 | roll 180° 뒤 |
| --- | --- | --- |
| $x$ | world $+x$ | world $+x$ |
| $y$ | world $+y$ | world $-y$ |
| $z$ | world $+z$ (위) | world $-z$ (아래) |

이제 yaw 45° 를 더하면 extrinsic 은 위를 향한 world $z$ 축 둘레로 돈다. 오른손 엄지를 위로 세우면 손가락은 위에서 내려다볼 때 반시계 방향으로
감기므로, 끝단은 반시계 방향으로 45° 돈다. intrinsic 은 끝단 $z$ 축 둘레로 도는데, roll 180° 로 이 축이 아래를 향하고 있다. 엄지를 아래로
세우면 손가락은 위에서 보아 시계 방향으로 감기므로, 같은 +45° 가 반대로 돈다.

![위에서 내려다본 끝단. roll 180° 로 끝단 z 가 아래를 향한 뒤, extrinsic 은 위를 향한 world z 기준으로 +45° 돌아 끝단 x 가 (0.71, 0.71) 로 반시계 방향으로 가고, intrinsic 은 아래를 향한 끝단 z 기준으로 +45° 돌아 (0.71, −0.71) 로 시계 방향으로 간다](figures/topview-steps.svg)

pitch 도 같은 이유로 반대로 돈다. roll 180° 뒤의 끝단 $y$ 는 world $-y$ 를 향하므로, intrinsic 의 pitch +30° 는 world $y$ 기준으로는 −30° 회전이다. 그래서 아래를
보던 끝단 $z$ 가 기우는 방향이 반대가 된다(모두 직접 계산).

| 입력 | extrinsic 결과 | intrinsic 결과 | 두 자세 차이 |
| --- | --- | --- | --- |
| $(180°, 0°, 45°)$ | 끝단 $x = (0.71, 0.71, 0)$ | 끝단 $x = (0.71, -0.71, 0)$ | 90° |
| $(180°, 30°, 0°)$ | 끝단 $z = (-0.50, 0, -0.87)$ | 끝단 $z = (0.50, 0, -0.87)$ | 60° |

Isaac Sim 의 Lite6 에 $(180°, 0°, 45°)$ 를 명령했더니, 손목 끝 joint6 은 extrinsic 에서 −0.785 rad 돌았고 intrinsic 에서 +0.785 rad 돌았다(직접 실험,
roll 180° 자세에서 잰 변화량). 0.785 rad 는 45° 이므로, 두 규약에서 joint6 이 같은 크기만큼 반대로 돌았다. $(180°, 30°, 0°)$ 에서는 어깨의
joint2 가 extrinsic 에서 +0.381 rad, intrinsic 에서 −0.359 rad 로 반대쪽으로 움직여 끝단을 서로 반대로 기울였다.

$(180°, 0°, 45°)$ 를 $(x, y, z, w)$ 순서의 quaternion 으로 바꾸면 extrinsic 은 $(0.924, 0.383, 0, 0)$ 이고 intrinsic 은 $(0.924, -0.383, 0, 0)$
이다(직접 계산). 두 quaternion 은 숫자의 크기가 같고 부호 하나만 달라서, 로그를 대충 훑으면 같은 명령으로 보이기 쉽다.

> **오해** roll 180° 로 끝단을 뒤집은 뒤 yaw 를 + 로 주면, 위에서 보아 반시계 방향으로 돈다.
>
> **사실** extrinsic 에서만 반시계 방향으로 돈다. intrinsic 은 아래를 향한 끝단 $z$ 둘레로 돌아서 위에서 보면 시계 방향이고, $(180°, 0°, 45°)$ 에서 두 결과는 90° 다르다.

**확인 문제.** intrinsic $X \to Y \to Z$ 로 $(180°, 0°, -30°)$ 를 넣으면 끝단 $x$ 는 world 에서 어느 방향을 향하는가?

<details><summary>답 보기</summary>

roll 180° 로 끝단 $z$ 가 아래를 향한 뒤 그 축 둘레로 −30° 돌면, 위에서 보아 반시계 방향으로 30° 돈다. 끝단 $x$ 는 world $+x$ 에서 반시계로 30°
돈 $(\cos 30°, \sin 30°, 0) = (0.87, 0.50, 0)$ 을 향한다. extrinsic 이었다면 위를 향한 world $z$ 둘레로 −30° 돌아서 끝단 $x$ 가 $(0.87, -0.50, 0)$
을 향한다.

</details>

## 자세를 조금씩 바꿀 때

자세 명령은 한 번 정한 뒤에도 각도를 바꿔 가며 고친다. 사람이 끝단을 조금씩 돌리며 맞추기도 하고, 프로그램이 yaw 만 바꾸어 물체 방향에
손목을 맞추기도 한다. 이때 각도 하나를 바꾼 회전이 world 축 둘레인지 끝단 축 둘레인지가 규약에 따라 갈린다.

extrinsic $x \to y \to z$ 의 행렬 $R_z(\text{yaw})\,R_y(\text{pitch})\,R_x(\text{roll})$ 에서 yaw 를 $\Delta$ 만큼 바꾸면
$R_z(\Delta)$ 가 맨 왼쪽에 붙고, 왼쪽 곱이므로 world $z$ 축 둘레의 회전이 된다. roll 을 바꾸면 $R_x(\Delta)$ 가 맨 오른쪽에 붙어 끝단 $x$ 축
둘레의 회전이 된다. intrinsic $X \to Y \to Z$ 에서는 반대로 yaw 가 맨 오른쪽에 있어서 끝단 $z$ 축 둘레로 돌고, roll 이 맨 왼쪽에 있어서 world
$x$ 축 둘레로 돈다.

| 바꾸는 각도 | extrinsic $x \to y \to z$ | intrinsic $X \to Y \to Z$ |
| --- | --- | --- |
| roll | 끝단 $x$ 축 둘레 | world $x$ 축 둘레 |
| pitch | 어느 쪽 축도 아님 | 어느 쪽 축도 아님 |
| yaw | world $z$ 축 둘레 | 끝단 $z$ 축 둘레 |

행렬의 맨 왼쪽 각도는 world 축 기준으로 돌고, 맨 오른쪽 각도는 끝단 축 기준으로 돈다. 가운데의 pitch 는 앞뒤 행렬 사이에 끼어 있어서 어느 쪽
축 하나로도 적히지 않는다(직접 계산).

예를 들어 roll 180°, pitch 30° 로 끝단을 아래로 향하게 하고 30° 기울여 둔 채 yaw 만 0° 에서 60° 로 바꾼다. extrinsic 은 world $z$ 둘레로 돌아서
끝단 $z$ 가 수직에서 30° 기운 채 world $z$ 축 둘레로 원뿔을 그리며 돈다. intrinsic 은 끝단 $z$ 둘레로 돌아서 끝단 $z$ 는 제자리에 있고 끝단 $x$ 만 그 둘레로
돈다(모두 직접 계산).

| yaw | extrinsic 의 끝단 $z$ | intrinsic 의 끝단 $z$ | intrinsic 의 끝단 $x$ |
| --- | --- | --- | --- |
| 0° | $(-0.50, 0.00, -0.87)$ | $(0.50, 0.00, -0.87)$ | $(0.87, 0.00, 0.50)$ |
| 20° | $(-0.47, -0.17, -0.87)$ | $(0.50, 0.00, -0.87)$ | $(0.81, -0.34, 0.47)$ |
| 40° | $(-0.38, -0.32, -0.87)$ | $(0.50, 0.00, -0.87)$ | $(0.66, -0.64, 0.38)$ |
| 60° | $(-0.25, -0.43, -0.87)$ | $(0.50, 0.00, -0.87)$ | $(0.43, -0.87, 0.25)$ |

![roll 180°, pitch 30° 에서 yaw 를 0°, 20°, 40°, 60° 로 바꾸면 extrinsic 은 끝단 z 가 30° 기운 채 world z 둘레를 돌고, intrinsic 은 끝단 z 가 (0.50, 0.00, −0.87) 에 머물고 끝단 x 만 끝단 z 둘레로 돈다](figures/yaw-sweep.svg)

이 차이는 로봇의 관절에서 그대로 보인다. Lite6 의 마지막 관절 joint6 은 link6 의 $z$ 축 둘레로 돌고(xarm_ros2 의 `lite6.urdf.xacro`,
`axis xyz="0 0 1"`), 끝단 frame `link_eef` 는 link6 에 이동도 회전도 없이 붙어 있다(`xarm_device_macro.xacro`, `origin xyz="0 0 0" rpy="0 0 0"`).
그래서 끝단 $z$ 둘레의 회전은 joint6 하나만으로 만들 수 있지만, world $z$ 둘레의 회전은 끝단 $z$ 의 방향을 바꾸므로 손목과 팔의 다른 관절이
함께 움직여야 한다.

Isaac Sim 의 Lite6 에서 끝단 위치를 고정하고 위의 yaw 0° → 60° 를 명령한 결과는 아래와 같다(직접 실험, 관절 각도 변화량, 단위 rad).

| 규약 | joint1 | joint2 | joint3 | joint4 | joint5 | joint6 |
| --- | --- | --- | --- | --- | --- | --- |
| extrinsic | +0.217 | −0.147 | −0.189 | −0.388 | −0.179 | −0.669 |
| intrinsic | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 | +1.047 |

intrinsic 에서는 joint6 만 돌았고, 돈 각도 1.047 rad 는 60° 다. 물체의 방향에 맞춰 손목만 돌리는 작업에서는 끝단 축 기준 회전이 관절 하나로
끝나고, 다른 관절이 움직이지 않아서 팔이 주변과 부딪힐 걱정도 적다. 반대로 카메라 영상의 위아래처럼 world 기준 방향을 지켜야 하는 작업에는
world 축 기준 회전이 맞다. 어느 쪽이 옳은지는 작업에 따라 달라서, 규약도 작업의 의도에 맞게 골라야 한다.

<details><summary><b>심화: 가운데 각도가 어느 축 하나로도 적히지 않는 이유</b></summary>

extrinsic 에서 pitch 를 바꾸면 $R_z(\text{yaw})\,R_y(\text{pitch} + \Delta)\,R_x(\text{roll}) = R_z(\text{yaw})\,R_y(\text{pitch})\,R_y(\Delta)\,R_x(\text{roll})$ 이다. $R_y(\Delta)$ 를 왼쪽 끝이나 오른쪽
끝으로 옮기려면 $R_z(\text{yaw})$ 나 $R_x(\text{roll})$ 와 자리를 바꿔야 하는데, 서로 다른 축의 회전은 자리를 바꿀 수 없다. 대신 아래처럼 적을 수 있다.

$$
R_z(\text{yaw})\,R_y(\Delta)\,R_y(\text{pitch})\,R_x(\text{roll}) = \big(R_z(\text{yaw})\,R_y(\Delta)\,R_z(\text{yaw})^{\top}\big)\,R
$$

$R$ 은 바꾸기 전의 자세 $R_z(\text{yaw})\,R_y(\text{pitch})\,R_x(\text{roll})$ 이다. 괄호 안은 world $y$ 축을 world $z$ 둘레로 yaw 만큼 돌린 축 둘레의 회전이다. 그래서 extrinsic 의 pitch 는 yaw 만큼 돌아간
중간 축 둘레로 돌고, 이 축은 world 축도 끝단 축도 아니다. $(180°, 30°, 45°)$ 에서 pitch 를 20° 바꾼 회전은 world $y$ 둘레의 회전과도 다르고 끝단
$y$ 둘레의 회전과도 다르다(직접 계산).

</details>

**확인 문제.** extrinsic $x \to y \to z$ 로 끝단 자세를 정한 프로그램에서, 사용자가 끝단을 끝단 자신의 $x$ 축 둘레로만 조금 돌리고 싶다. 세 각도 중
어느 것을 바꾸면 되는가?

<details><summary>답 보기</summary>

roll 이다. extrinsic $x \to y \to z$ 의 행렬 $R_z R_y R_x$ 에서 roll 은 맨 오른쪽이라, roll 을 바꾸면 오른쪽에 $R_x(\Delta)$ 가 붙고 오른쪽 곱은
끝단 자신의 $x$ 축 둘레 회전이다.

</details>

## 각도로 되돌리기

rotation matrix 나 quaternion 을 사람이 읽으려면 다시 각도 세 개로 바꾼다. 그런데 같은 자세를 가리키는 각도는 여러 벌이다. Tait-Bryan
angle 에서는 $(r, p, y)$ 와 $(r + 180°, 180° - p, y + 180°)$ 가 같은 자세이고, 한 바퀴 360° 를 더하거나 빼도 같은 자세다. 예를 들어 extrinsic
$(180°, 30°, 45°)$ 와 $(0°, 150°, -135°)$ 는 같은 행렬이다(직접 계산).

그래서 라이브러리는 범위를 정해 한 벌만 돌려준다. SciPy 의 `as_euler` 는 첫 각도와 셋째 각도를 −180° ~ 180° 에서 고른다. 가운데 각도는 세 축이
모두 다르면 −90° ~ 90° 에서 고르고, 첫 축과 셋째 축이 같으면 0° ~ 180° 에서 고른다. $(0°, 150°, -135°)$ 로 만든 자세를 `as_euler('xyz')` 로 되돌리면 가운데 각도가
−90° ~ 90° 안에 들도록 $(180°, 30°, 45°)$ 가 나온다(직접 계산). 넣은 숫자와 꺼낸 숫자가 달라도 자세는 같다.

범위의 경계인 ±180° 근처에서는 꺼낸 숫자가 크게 뛴다. roll 170° 와 −170° 는 숫자로는 340 차이지만 원 위에서는 20° 떨어진 이웃이다. 끝단이 roll 180° 근처에서 1° 쯤
흔들리면, 꺼낸 roll 이 179° 와 −179° 사이를 오가며 그래프에 358 짜리 계단이 생긴다.

![roll 170° 와 −170° 는 숫자 줄에서 340 떨어져 있지만 원 위에서는 20° 떨어진 이웃한 자세다](figures/angle-wrap.svg)

그래서 두 자세의 차이는 각도 숫자를 빼서 구하지 않는다. $R_1^{\top} R_2$ 의 회전 각도를 재면, roll 170° 와 −170° 사이는 20° 로 바르게 나온다.
두 자세 사이를 이을 때도 각도 숫자를 선형으로 섞으면 170° 에서 −170° 로 가는 길이 0° 를 지나 340° 를 도는 길이 된다. 이때는
[Rigid Transforms](../transforms/README.md) 의 slerp 처럼 quaternion 으로 잇는다.

pitch 가 ±90° 근처인 자세도 조심한다. [Rigid Transforms](../transforms/README.md) 에서 본 gimbal lock 때문에 roll 과 yaw 를 따로 정할 수 없고,
자세가 조금만 바뀌어도 꺼낸 roll 과 yaw 가 크게 바뀐다. SciPy 는 이 경우 gimbal lock 경고를 낸다.

> **오해** 두 자세의 roll, pitch, yaw 숫자 차이가 작으면 두 자세도 가깝고, 숫자 차이가 크면 자세도 멀다.
>
> **사실** roll 170° 와 −170° 는 숫자로 340 차이지만 자세는 20° 차이다. pitch 90° 근처에서는 반대로 자세가 조금 바뀌어도 숫자가 크게 뛴다. 자세의 차이는 $R_1^{\top} R_2$ 의 회전 각도로 잰다.

**확인 문제.** 측정한 끝단의 roll 이 179° 이고 목표의 roll 이 −179° 다(pitch 와 yaw 는 같다). 두 자세는 몇 도 다른가?

<details><summary>답 보기</summary>

2° 다. 179° 에서 2° 더 돌면 181° 이고, 181° 에서 360° 를 빼면 −179° 다. 숫자의 차이 358 은 자세의 차이가 아니다.

</details>

## 도구의 규약 확인

규약은 문서에서 먼저 찾는다. 이 강의에서 다룬 도구의 문서와 소스 코드에는 아래처럼 적혀 있다.

| 도구 | 문서나 소스에 적힌 것 | 이 강의의 이름 |
| --- | --- | --- |
| URDF `rpy` | 고정된 축 $x$, $y$, $z$ 순서([Rigid Transforms](../transforms/README.md#roll-pitch-yaw)), urdfdom 은 `setFromRPY` 로 읽음 | extrinsic $x \to y \to z$ |
| tf2 `setRPY` | "Set the quaternion using fixed axis RPY" | extrinsic $x \to y \to z$ |
| SciPy `from_euler` | 소문자 extrinsic, 대문자 intrinsic, 섞을 수 없음 | 문자열이 정함 |
| Isaac Sim 6.2 `euler_angles_to_quaternion` | 기본 `extrinsic=True` 는 Rz Ry Rx, `False` 는 Rx Ry Rz, 입력은 늘 [roll, pitch, yaw] | 기본 extrinsic $x \to y \to z$ |
| Eigen `eulerAngles` | 돌려준 각도는 `AngleAxis` 를 차례로 오른쪽에 곱한 행렬과 같음, "right-multiply conventions" | intrinsic |
| xArm Python SDK `set_position` | roll 은 X 축, pitch 는 Y 축, yaw 는 Z 축 회전이라고만 적음 | 문서에 없음 |

축 순서와 기준 축 말고도 각도의 단위와 quaternion 의 순서를 틀리기 쉽다. Isaac Sim 의 `euler_angles_to_quaternion` 은 `degrees` 의 기본값이 `False` 라서 90 을 넣으면
90 rad 로 읽는다. 이 함수가 돌려주는 quaternion 은 $(w, x, y, z)$ 순서지만, 자세를 quaternion 으로 담는 ROS 2 의 `geometry_msgs/Pose` 는
$(x, y, z, w)$ 순서다. [끝단이 아래를 보는 자세](#끝단이-아래를-보는-자세) 에서 본 extrinsic $(180°, 0°, 45°)$ 의 quaternion 은 $(x, y, z, w)$ 로 $(0.924, 0.383, 0, 0)$ 이고 $(w, x, y, z)$ 로는
$(0, 0.924, 0.383, 0)$ 이라, 순서를 잘못 옮기면 전혀 다른 자세가 된다(직접 계산).

문서가 없거나 믿기 어려우면 시험 입력으로 판별한다. 축 하나만 쓰는 입력에서는 두 규약의 결과가 같아서 규약을 가릴 수 없으므로, 이런 입력은
각도의 단위와 부호를 확인하는 데만 쓴다. 규약은 두 축을 크게 쓰는 입력으로 가린다. 예를 들어 roll 90°, pitch 0°, yaw 90° 를 넣으면 끝단 $z$ 가
0 과 ±1 로만 이루어진 방향을 가리켜 눈으로 읽기 쉽다(직접 계산).

| 입력 $(90°, 0°, 90°)$ 의 끝단 $z$ | 판정 |
| --- | --- |
| world $+x$, $(1, 0, 0)$ | extrinsic $x \to y \to z$ ($R_z R_y R_x$) |
| world $-y$, $(0, -1, 0)$ | intrinsic $X \to Y \to Z$ ($R_x R_y R_z$) |
| 그 밖의 방향 | 축 순서가 다르거나 단위가 다름 |

![roll 90°, pitch 0°, yaw 90° 를 넣으면 extrinsic 에서는 끝단 z 가 world +x (1, 0, 0) 을, intrinsic 에서는 world −y (0, −1, 0) 를 가리킨다](figures/convention-test.svg)

시험은 세 단계로 한다. 먼저 $(90°, 0°, 0°)$ 와 $(0°, 0°, 90°)$ 로 각 각도가 정말 $x$ 축과 $z$ 축 회전인지, 단위가 degree 인지 radian 인지 본다.
roll 90° 를 넣으면 끝단 $z$ 가 world $-y$ 를 가리켜야 하고, yaw 90° 를 넣으면 끝단 $x$ 가 world $+y$ 를 가리켜야 한다(직접 계산). 다음으로 $(90°, 0°, 90°)$ 를 넣고 끝단 $z$
의 방향을 위 표와 맞춘다. 마지막으로 $(180°, 30°, 45°)$ 처럼 쓸 자세와 비슷한 입력에서 명령과 측정의 차이를 회전 각도로 잰다.

로봇의 끝단 방향은 시뮬레이터에서는 TF 나 prim 의 world pose 로 확인하고, 실물에서는 끝단에 붙인 막대나 카메라 영상으로 확인한다. 규약을 확인한 뒤에는
프로그램 사이에서 자세를 주고받을 때 quaternion 이나 rotation matrix 를 쓰고, Euler angle 은 사람이 입력하고 읽는 자리에만 남긴다. 각도를 쓰는
자리에는 축 순서와 기준 축을 이름에 적어 둔다.

> **오해** roll, pitch, yaw 라는 이름을 쓰는 두 도구는 같은 규약을 쓴다.
>
> **사실** tf2 의 `setRPY` 는 고정 축 기준이고 SciPy 의 `'XYZ'` 는 끝단 축 기준이라, 같은 $(180°, 30°, 45°)$ 에서 두 자세가 107° 다르다(직접 계산). 이름이 아니라 문서나 시험 입력으로 확인한다.

**확인 문제.** 문서가 없는 로봇 SDK 에 $(90°, 0°, 90°)$ 를 degree 로 넣었더니 끝단 $z$ 가 world $-y$ 를 향했다. SciPy 로 이 SDK 와 같은 자세를
만들려면 `from_euler` 에 어떤 축 문자열을 주어야 하는가?

<details><summary>답 보기</summary>

`'XYZ'` 다. $(90°, 0°, 90°)$ 에서 끝단 $z$ 가 $(0, -1, 0)$ 이면 행렬은 $R_x R_y R_z$ 이고, 이 행렬은 intrinsic $X \to Y \to Z$ 라서 SciPy 에서는 대문자
`'XYZ'` 로 쓴다.
같은 행렬을 소문자로 쓰려면 `'zyx'` 에 각도를 $(y, p, r)$ 순서로 넣는다.

</details>

## 정리

- roll, pitch, yaw 세 숫자는 축 순서와 기준 축을 함께 알아야 자세가 된다. 같은 글자 순서라도 고정된 world 축 기준인 extrinsic 은 $R_z R_y R_x$
  로 곱하고 함께 도는 끝단 축 기준인 intrinsic 은 $R_x R_y R_z$ 로 곱해서, $(180°, 30°, 45°)$ 에서 두 자세가 107° 다르다. 축 순서와 규약을 함께
  뒤집은 쌍만 같은 행렬이다
- 끝단이 아래를 보는 roll 180° 자세에서는 intrinsic 의 pitch 와 yaw 가 뒤집힌 끝단 축 기준이라 world 에서 보면 반대로 돈다. 행렬의 맨 왼쪽 각도는
  world 축 둘레로 돌고 맨 오른쪽 각도는 끝단 축 둘레로 돌아서, 같은 yaw 변화에도 규약에 따라 joint6 하나만 돌거나 팔 전체가 움직인다
- 규약은 문서로 먼저 확인하고, 없으면 $(90°, 0°, 90°)$ 같은 두 축 입력으로 판별한다. 자세의 차이는 각도 숫자가 아니라 회전 각도로 재고, 프로그램
  사이에서는 quaternion 의 순서까지 맞춰 주고받는다

다음 강의는 이렇게 정한 자세 명령을 시뮬레이터 속 로봇이 따라가게 만드는 법을 다룬다. 로봇 모델을 시뮬레이터 형식으로 옮기고, 질량과 충돌 모양과 관절
drive 를 설정한 뒤, ROS 2 와 MoveIt 2 에서 보낸 목표 자세를 시뮬레이터의 팔이 따라가는지 확인한다.

## 참고 자료

- [SciPy `Rotation.from_euler`](https://docs.scipy.org/doc/scipy/reference/generated/scipy.spatial.transform.Rotation.from_euler.html): 소문자가 extrinsic 이고 대문자가 intrinsic 이라는 규칙과 두 규약의 설명
- [SciPy `_rotation.py` 의 `as_euler`](https://github.com/scipy/scipy/blob/main/scipy/spatial/transform/_rotation.py): 꺼낸 각도의 범위와 gimbal lock 경고
- [tf2 `Quaternion.hpp`](https://github.com/ros2/geometry2/blob/rolling/tf2/include/tf2/LinearMath/Quaternion.hpp): `setRPY` 의 "fixed axis RPY" 주석. 바로 옆 `setEuler` 는 축 배정이 달라 헷갈리지 않게 읽는다
- [urdfdom_headers `pose.hpp`](https://github.com/ros/urdfdom_headers/blob/rolling/include/urdf_model/pose.hpp): URDF 의 `rpy` 를 `setFromRPY` 로 읽는 코드
- [Isaac Sim v6.2.0 `transform.py`](https://github.com/isaac-sim/IsaacSim/blob/v6.2.0/source/extensions/isaacsim.core.experimental.utils/python/impl/transform.py): `euler_angles_to_quaternion` 의 `extrinsic`, `degrees` 기본값과 $(w, x, y, z)$ 순서
- [Eigen Geometry module](https://eigen.tuxfamily.org/dox/group__Geometry__Module.html): `eulerAngles` 의 "right-multiply conventions" 와 Z, X, Z 예시
- [xArm Python SDK `xarm_api.py`](https://github.com/xArm-Developer/xArm-Python-SDK/blob/master/xarm/wrapper/xarm_api.py): `set_position` 의 roll, pitch, yaw 설명
- [geometry_msgs `Pose.msg`](https://github.com/ros2/common_interfaces/blob/rolling/geometry_msgs/msg/Pose.msg): ROS 2 의 자세는 quaternion $(x, y, z, w)$
- [xarm_ros2 `lite6.urdf.xacro`](https://github.com/xArm-Developer/xarm_ros2/blob/humble/xarm_description/urdf/lite6/lite6.urdf.xacro) 와 [`xarm_device_macro.xacro`](https://github.com/xArm-Developer/xarm_ros2/blob/humble/xarm_description/urdf/xarm_device_macro.xacro): Lite6 joint6 의 축과 `link_eef` 의 위치
