import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CookingPan, type OrderStatus } from '@/components/motion/CookingPan';

describe('CookingPan animation states', () => {
  it('renders flickering flames and tossing pizza ONLY in cooking state', () => {
    const html = renderToStaticMarkup(createElement(CookingPan, { status: 'cooking' }));
    expect(html).toContain('data-cooking="true"');
    expect(html).toContain('class="cook-fire"');
    expect(html).toContain('class="cook-toss"');
  });

  it.each<OrderStatus>(['new', 'ready', 'done', 'cancelled'])(
    'does not animate flames or toss in %s state',
    (status) => {
      const html = renderToStaticMarkup(createElement(CookingPan, { status }));
      expect(html).toContain('data-cooking="false"');
      expect(html).toContain(`data-status="${status}"`);
      expect(html).not.toContain('cook-fire');
      expect(html).not.toContain('cook-toss');
    }
  );
});
