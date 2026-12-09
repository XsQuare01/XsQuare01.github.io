// 도판의 내용(그림, 단계 도식, 실험)을 어두운 판 상자 하나로 감싸고 캡션은 그 밖에 둔다.
//
//   figure.post-figure > (내용…, figcaption)
//   → figure.post-figure > (div.post-figure-plate > 내용…, figcaption)
//
// 어두운 판의 색 · 테두리 · 모서리는 figure가 아니라 판 상자가 진다. 그래야 캡션이 판 아래
// 종이 위에 놓이고, 판이 코드 블록과 같은 모양(내용만 담은 판)이 된다(#82).
//
// 이 플러그인은 rehypePlugins 배열의 **마지막**에 돌아야 한다. rehypeSvgSteps와
// rehypeSvgLabs는 figure의 직접 자식 img를 찾는다. 판 상자로 먼저 감싸면 둘 다 대상을
// 찾지 못하고, 단계 도식과 실험이 오류 없이 정적 img로 남는다. 순서는
// rehype-figure-plate.test.mjs가 astro.config.mjs를 읽어 확인한다.
//
// 판 상자 기준으로 동작하는 런타임 코드: PostLayout.astro(단계 버튼 삽입, 단계 도식 확대),
// svg-labs.css(실험이 켜지면 정적 그림 숨김).

export const PLATE_CLASS = 'post-figure-plate';

const classesOf = (node) => {
  const value = node.properties?.className;
  if (Array.isArray(value)) return value;
  return typeof value === 'string' ? value.split(/\s+/) : [];
};

const isPlate = (node) => node.tagName === 'div' && classesOf(node).includes(PLATE_CLASS);

function wrap(figure) {
  const captions = figure.children.filter((child) => child.tagName === 'figcaption');
  const content = figure.children.filter((child) => child.tagName !== 'figcaption');
  // 이미 감싼 도판이면 그대로 둔다(플러그인이 두 번 등록돼도 판 상자가 겹치지 않게).
  if (content.length === 1 && isPlate(content[0])) return;
  const plate = { type: 'element', tagName: 'div', properties: { className: [PLATE_CLASS] }, children: content };
  figure.children = [plate, ...captions];
}

export function rehypeFigurePlate() {
  return (tree) => {
    const walk = (node) => {
      if (!node.children) return;
      if (node.tagName === 'figure' && classesOf(node).includes('post-figure')) {
        wrap(node);
        return;
      }
      node.children.forEach(walk);
    };
    walk(tree);
  };
}
