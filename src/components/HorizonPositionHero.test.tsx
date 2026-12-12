import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { HorizonPositionHero } from './HorizonPositionHero';

describe('HorizonPositionHero (calm big-amount layout)', () => {
  it('renders a structured 2-column You paid / Your share strip with Why pill for large amounts', () => {
    const html = renderToStaticMarkup(
      <HorizonPositionHero
        eyebrow="You're settled"
        amount="₹ 0.00"
        caption=""
        tone={0}
        stats={[]}
        calm
        detailItems={[
          { label: 'You paid', value: '₹ 179,790.15' },
          { label: 'Your share', value: '₹ 143,724.11' },
        ]}
        onWhy={() => {}}
        updatedLabel="Updated 17d ago"
      />,
    );

    expect(html).toContain('horizon-position-hero-detail is-why is-structured');
    expect(html).toContain('horizon-position-hero-detail-grid');
    expect(html).toContain('You paid');
    expect(html).toContain('₹ 179,790.15');
    expect(html).toContain('Your share');
    expect(html).toContain('₹ 143,724.11');
    expect(html).toContain('horizon-position-hero-why-label');
    expect(html).not.toContain('Your share is');
  });

  it('scales long headline figures and keeps each counterparty name+amount paired', () => {
    const html = renderToStaticMarkup(
      <HorizonPositionHero
        eyebrow="You owe"
        amount="₹ 12,34,567.89"
        caption=""
        tone={-1}
        stats={[]}
        calm
        whoItems={[
          { name: 'Upama', amount: '₹ 179,790.15' },
          { name: 'Suyog', amount: '₹ 143,724.11' },
        ]}
        detailItems={[
          { label: 'You paid', value: '₹ 179,790.15' },
          { label: 'Your share', value: '₹ 143,724.11' },
        ]}
        onWhy={() => {}}
      />,
    );

    expect(html).toContain('horizon-position-hero-amount amount-mono is-long');
    expect(html).toContain('horizon-position-hero-who-pair');
    expect(html).toContain('Upama');
    expect(html).toContain('Suyog');
    expect(html).toContain('horizon-position-hero-who-sep');
  });

  it('keeps legacy 3-column stats untouched when calm desk is OFF', () => {
    const html = renderToStaticMarkup(
      <HorizonPositionHero
        eyebrow="Your position"
        amount="−₹ 143,724.11"
        caption="you owe"
        tone={-1}
        stats={[
          { label: 'Your share', value: '₹ 143,724.11' },
          { label: 'You paid', value: '₹ 179,790.15' },
          { label: 'Total spent', value: '₹ 431,172.33' },
        ]}
      />,
    );

    expect(html).toContain('horizon-position-hero-stats');
    expect(html).not.toContain('horizon-position-hero-detail');
    expect(html).not.toContain('is-calm');
  });
});
