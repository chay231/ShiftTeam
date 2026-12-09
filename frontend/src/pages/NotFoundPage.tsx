import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Section} from '@astryxdesign/core/Section';

import {AppLink} from '../components/layout/AppLink';

export function NotFoundPage() {
  return (
    <Section padding={5}>
      <EmptyState
        title="Страница не найдена"
        description="Такого адреса нет. Вернитесь на главную или откройте каталог моделей."
        actions={
          <Button label="На главную" href="/" as={AppLink} variant="primary" />
        }
      />
    </Section>
  );
}
