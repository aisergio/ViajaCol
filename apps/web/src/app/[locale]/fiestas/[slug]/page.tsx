import {
  DetailPage,
  detailMetadata,
  detailParams,
  type SlugProps,
} from '@viajacol/catalog/components/catalog/pages';
import { QueryProvider } from '@viajacol/shell/components/providers/QueryProvider';
import { NextEditionCountdown } from '@/features/festival-countdown/view/NextEditionCountdown';

export const dynamicParams = false;

export function generateStaticParams() {
  return detailParams('fiestas');
}

export function generateMetadata(props: SlugProps) {
  return detailMetadata('fiestas', props);
}

export default function Page(props: SlugProps) {
  return (
    <DetailPage
      category="fiestas"
      params={props.params}
      extra={(item) => (
        // Próxima edición y cuenta regresiva (spec 005, US3): isla de cliente con espacio reservado.
        <QueryProvider>
          <NextEditionCountdown festival={item.slug} />
        </QueryProvider>
      )}
    />
  );
}
