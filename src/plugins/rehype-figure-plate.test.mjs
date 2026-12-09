import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rehypeFigurePlate, PLATE_CLASS } from './rehype-figure-plate.mjs';
import { rehypeSvgSteps } from './rehype-svg-steps.mjs';

// 이 파일도 package.json의 "test:js"에 경로를 손으로 적어 등록한다(글롭이 아니다).

const el = (tagName, props = {}, children = []) => ({ type: 'element', tagName, properties: props, children });
const img = (cls) => el('img', cls ? { src: '/images/a.svg', alt: '설명', className: [cls] } : { src: '/images/a.svg', alt: '설명' });
const caption = () => el('figcaption', {}, [{ type: 'text', value: '설명' }]);
const postFigure = (...children) => el('figure', { className: ['post-figure'] }, children);
const run = (tree) => { rehypeFigurePlate()(tree); return tree; };
const isPlate = (node) => node.tagName === 'div' && (node.properties.className || []).includes(PLATE_CLASS);

test('일반 도판: figcaption을 뺀 자식이 판 상자에 들어가고 figcaption은 판 밖 마지막에 남는다', () => {
  const fig = postFigure(img(), caption());
  run({ type: 'root', children: [fig] });
  assert.equal(fig.children.length, 2);
  assert.ok(isPlate(fig.children[0]));
  assert.deepEqual(fig.children[0].properties.className, [PLATE_CLASS]);
  assert.deepEqual(fig.children[0].children.map((n) => n.tagName), ['img']);
  assert.equal(fig.children[1].tagName, 'figcaption');
});

test('앞 플러그인이 만든 자식(인라인 svg, 실험의 정적 그림과 움직이는 상자)은 순서를 지킨 채 판 상자 하나에 들어간다', () => {
  const steps = postFigure(el('svg'), caption());
  const staticImg = img('lab-static');
  const live = el('div', { className: ['lab-live'], hidden: true });
  const lab = postFigure(staticImg, live, caption());
  run({ type: 'root', children: [steps, lab] });

  assert.deepEqual(steps.children[0].children.map((n) => n.tagName), ['svg']);
  assert.equal(steps.children[1].tagName, 'figcaption');
  assert.equal(lab.children.length, 2);
  assert.equal(lab.children[0].children[0], staticImg);
  assert.equal(lab.children[0].children[1], live);
  assert.equal(lab.children[1].tagName, 'figcaption');
});

test('figcaption이 없는 도판도 자식 전부가 판 상자에 들어간다', () => {
  const fig = postFigure(img());
  run({ type: 'root', children: [fig] });
  assert.equal(fig.children.length, 1);
  assert.ok(isPlate(fig.children[0]));
  assert.deepEqual(fig.children[0].children.map((n) => n.tagName), ['img']);
});

test('post-figure가 아닌 figure는 건드리지 않는다', () => {
  const tree = { type: 'root', children: [el('figure', {}, [img(), caption()]), el('figure', { className: ['other'] }, [img()])] };
  const before = structuredClone(tree);
  run(tree);
  assert.deepEqual(tree, before);
});

test('두 번 돌려도 판 상자가 겹치지 않는다', () => {
  const fig = postFigure(img(), caption());
  const tree = { type: 'root', children: [fig] };
  run(tree);
  const once = structuredClone(tree);
  run(tree);
  assert.deepEqual(tree, once);
  assert.ok(!fig.children[0].children.some(isPlate));
});

test('깊이 들어 있는 도판도 찾는다', () => {
  const fig = postFigure(img(), caption());
  run({ type: 'root', children: [el('div', {}, [el('section', {}, [fig])])] });
  assert.ok(isPlate(fig.children[0]));
  assert.equal(fig.children[1].tagName, 'figcaption');
});

test('빌드 설정에서 다른 플러그인보다 뒤에, 맨 factory로 등록돼 있다', () => {
  // 앞의 rehypeSvgSteps·rehypeSvgLabs는 figure의 직접 자식 img를 찾는다. 판 상자로 먼저
  // 감싸면 둘 다 대상을 찾지 못하고 조용히 정적 img로 남는다. 그래서 순서를 테스트로 묶는다.
  const config = readFileSync(new URL('../../astro.config.mjs', import.meta.url), 'utf8');
  const list = config.match(/rehypePlugins:\s*\[([^\]]*)\]/);
  assert.ok(list, 'astro.config.mjs에서 rehypePlugins 배열을 찾지 못했다');
  const names = list[1].split(',').map((s) => s.trim()).filter(Boolean);
  assert.equal(names.at(-1), 'rehypeFigurePlate');
  assert.ok(names.includes('rehypeSvgSteps') && names.includes('rehypeSvgLabs'));
});

test('단계 도식 플러그인 뒤에 돌리면 인라인 svg가 판 상자 안에, figcaption은 판 밖에 놓인다', () => {
  const fig = postFigure(el('img', { src: '/ok-steps.svg', alt: '설명' }), caption());
  const tree = { type: 'root', children: [fig] };
  rehypeSvgSteps({ publicDir: 'test/fixtures' })(tree);
  rehypeFigurePlate()(tree);
  assert.ok((fig.properties.className || []).includes('svg-steps'));
  assert.ok(isPlate(fig.children[0]));
  assert.equal(fig.children[0].children[0].tagName, 'svg');
  assert.equal(fig.children.at(-1).tagName, 'figcaption');
  assert.equal(fig.children.length, 2);
});
