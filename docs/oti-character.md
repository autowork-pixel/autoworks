# 오티 캐릭터 · 비로그인 메인

내장 image_gen 도구로 제작한 기본 캐릭터입니다. 투명 PNG의 알파 채널을 유지했습니다.

- 에셋: `public/oti-guide-v1.png`
- 용도: 첫 화면, 검색·광고·콘텐츠 기능 소개, 가입 안내
- 동작: `oti-rig.js`와 `oti-rig.css`에서 몸통과 양손을 분리해 움직입니다. 오른손 인사 → 왼손 검색 카드 → 오른손 광고 카드 → 왼손 콘텐츠 카드 순서로 16초 동안 정리합니다. 손의 잡는 지점과 카드 좌표를 함께 계산하며 화면 크기가 바뀌면 다시 계산합니다.
- 몸통 레이어: `public/oti-body-v2.png`. 기본 PNG에서 양손만 제거한 내장 image_gen 편집 결과입니다. 양손은 기본 PNG를 SVG clipPath로 표시하고 팔 연결선은 SVG로 그립니다.
- 오티를 누르면 정리 동작을 잠깐 멈추고 비어 있는 손으로 인사합니다. 움직임 멈추기 버튼, 시스템의 동작 줄이기, 탭 비활성화와 화면 밖에서는 애니메이션을 멈춥니다. 동작 줄이기에서는 카드가 정리된 정지 화면을 표시합니다.
- 고객 분석·로그인·구독 로직은 변경하지 않습니다.

## 최종 생성 프롬프트

Use case: stylized-concept. Asset type: transparent 3D brand mascot cutout for a Korean marketing analytics website called Autoworks. Create ONE original character named Oti, a calm helpful tiny marketing colleague. Full body, centered, occupying 84% of a square canvas with 8% clear padding all around, no cropping. A round softly squared mint-green mochi body, a recessed warm ivory oval face, two small expressive dark evergreen oval eyes with subtle highlights, a tiny confident curved smile and tiny soft blush marks. Short rounded lavender-purple mitten arms, two tiny mint feet. One small curved mint sprout/tuft on the top, not a robot antenna. Matte soft clay / premium soft vinyl material, extremely appealing sculpted 3D toy, tactile rounded forms, soft studio lighting, gentle ambient occlusion, restrained highlights. Front three-quarter pose, looking warmly toward the viewer, right hand reaching slightly outward as if guiding a floating data card, left hand raised in a small friendly wave. Sophisticated charming adult-product mascot, simple recognizable silhouette, not a baby, not furry, not a robot, no clothes. Palette mint #91dfbd, cream #fff8e9, lilac #a99ae7, dark green #183d35. No surrounding props, no cards, no chart, no pedestal, no background scene, no text, no lettering, no logos, no watermark, no cast shadow outside the character. Genuinely transparent alpha background.


## 몸통 레이어 편집 프롬프트

방식: 내장 image_gen 도구, 기존 투명 PNG를 참조한 편집. 원본 캐릭터 파일은 유지합니다.

Edit target: the attached transparent Oti mascot PNG. This is a technical animation layer preparation, not a redesign. Change ONLY this: remove BOTH lavender-purple arms and hands completely. Reconstruct the small covered parts of the mint-green torso underneath so its outline is smooth and complete. Keep the identical character identity, mint body contour and size, cream face, eyes, smile, blush, tuft, two feet, lighting, texture, orientation, camera and EXACT image framing and positioning. Keep all existing empty padding. Do not enlarge, crop, recenter, reshape or redraw the face. No arms or hands, no purple remnants anywhere. Preserve a genuinely transparent alpha background. The result will be used as the body layer below separately animated hand layers matching the original.
