import { createPhoneViewer } from '../src/createPhoneViewer.js';
import glbUrl from '../model/source/apple_iphone_18_pro_max_black.glb?url';
import screenshotUrl from '../screenshot.webp';

// Storybook re-renders on every arg change: dispose the previous viewer so WebGL contexts don't pile up
let current = null;

export default {
  title: '3D/Phone Viewer',
  parameters: { layout: 'fullscreen' },
  argTypes: {
    screen: { control: 'text', description: '화면에 넣을 이미지 URL (data URI 가능)' },
    autoRotate: { control: 'boolean', description: '가만히 두면 턴테이블 자동 회전' },
    idleMs: { control: { type: 'range', min: 0, max: 10000, step: 500 }, description: '자동 회전 시작까지 대기(ms)' },
    turnSpeed: { control: { type: 'range', min: 0.2, max: 8, step: 0.1 }, description: '회전 속도 (2 ≈ 한 바퀴 30초)' },
    background: { control: 'color' },
    exposure: { control: { type: 'range', min: 0.3, max: 2, step: 0.05 } },
    height: { control: { type: 'range', min: 300, max: 1200, step: 50 }, description: '뷰어 높이(px)' },
  },
  args: {
    screen: screenshotUrl,
    autoRotate: true,
    idleMs: 3000,
    turnSpeed: 1.2,
    background: '#000000',
    exposure: 1,
    height: 700,
  },
  render: ({ height, ...args }) => {
    current?.dispose();
    const el = document.createElement('div');
    el.style.cssText = `width:100%;height:${height}px;background:${args.background};position:relative`;
    const err = document.createElement('div');
    err.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;color:#fff8;font:13px system-ui;pointer-events:none';
    err.textContent = 'Loading…';
    el.appendChild(err);
    // Mount after the element is in the DOM so it has a size
    requestAnimationFrame(() => {
      current = createPhoneViewer(el, { glb: glbUrl, ...args });
      current.ready.then(() => err.remove(), (e) => { err.textContent = '불러오기 실패: ' + e.message; });
    });
    return el;
  },
};

export const Default = {};

export const Turntable = {
  name: '바로 회전',
  args: { idleMs: 0, turnSpeed: 3 },
};

export const StaticNoRotate = {
  name: '자동 회전 끄기',
  args: { autoRotate: false },
};

export const LightBackground = {
  name: '밝은 배경',
  args: { background: '#f2f2f4' },
};
