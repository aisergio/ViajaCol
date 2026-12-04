'use client';

import { cn } from '@viajacol/ui';
import { useTranslations } from 'next-intl';
import { IntentLink } from '../../../components/IntentLink';
import { useNavigationViewModel } from '../viewmodel/useNavigationViewModel';

type Props = { className?: string; orientation?: 'horizontal' | 'vertical'; id?: string };

export function MainNav({ className, orientation = 'horizontal', id }: Props) {
  const t = useTranslations('nav');
  const tCommon = useTranslations('common');
  const { items } = useNavigationViewModel();

  return (
    <nav aria-label={t('label')} className={className} id={id}>
      {/* En horizontal los enlaces van juntos: su relleno (px-2) ya los separa 16 px, y a 1280 px el menú
          completo apenas cabe, sobre todo en Linux, donde el texto ocupa más (spec 009, research D-09). */}
      <ul className={cn('flex', orientation === 'vertical' ? 'flex-col gap-1' : 'items-center')}>
        {items.map((item) => (
          <li key={item.id}>
            {item.isDisabled ? (
              <span
                aria-disabled="true"
                className="inline-flex min-h-11 items-center gap-2 px-2 text-sm whitespace-nowrap text-muted"
              >
                {t(item.id)}
                <span className="rounded-sm bg-surface px-1.5 py-0.5 text-xs font-medium">
                  {tCommon('comingSoon')}
                </span>
              </span>
            ) : (
              <IntentLink
                href={item.href}
                aria-current={item.isActive ? 'page' : undefined}
                className={cn(
                  'relative inline-flex min-h-11 items-center px-2 text-sm font-semibold whitespace-nowrap transition-colors hover:text-primary',
                  item.isActive
                    ? 'text-primary after:absolute after:inset-x-2 after:bottom-1.5 after:h-0.5 after:rounded-full after:bg-primary'
                    : 'text-foreground',
                )}
              >
                {t(item.id)}
              </IntentLink>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
