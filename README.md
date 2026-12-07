# iPhone Viewer

스크린샷을 화면에 씌운 iPhone 3D 모델 뷰어 (three.js).

- 드래그: 회전 · 스크롤/핀치: 줌 · 우클릭 드래그: 이동 · 더블클릭: 시점 리셋
- 검정 배경 + 스튜디오 조명, 3초간 가만히 두면 턴테이블 자동 회전

## 바로 보기

`index.html`을 더블클릭하면 열립니다 (서버 불필요, 인터넷 연결 필요).
모델과 스크린샷은 `assets.js`에 base64로 들어 있으므로 `index.html`과 같은 폴더에 있어야 합니다.

## Storybook

```bash
npm install
npm run storybook
```

http://localhost:6006 → **3D / Phone Viewer**. Controls 패널에서 화면 이미지, 자동 회전, 대기 시간, 회전 속도, 배경색, 밝기를 바꿔볼 수 있습니다.

- 뷰어 모듈: `src/createPhoneViewer.js` (`index.html`의 인라인 코드와 같은 로직 — file:// 지원을 위해 따로 유지)
- 스토리: `stories/PhoneViewer.stories.js`
- 정적 빌드: `npm run build-storybook`
