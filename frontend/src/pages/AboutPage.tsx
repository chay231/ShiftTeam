/**
 * About page with concise ShiftTeam project overview.
 */

import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {List, ListItem} from '@astryxdesign/core/List';
import {Section} from '@astryxdesign/core/Section';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';

import {AppLink} from '../components/layout/AppLink';

const PRINCIPLES = [
  {
    label: 'Показываем узел, а не абстрактную схему',
    description:
      '2D-схема отвечает на вопрос «где находится деталь и какой инструмент нужен», а 3D-модель показывает форму узла и направление вращения.',
  },
  {
    label: 'Один шаг, одно действие',
    description:
      'Свечи меняются по одной, чтобы не перепутать порядок цилиндров 1–3–4–2. Каждый шаг синхронизирован с фрагментом 3D-анимации.',
  },
  {
    label: 'Интерактивная 3D-модель ВАЗ-2107',
    description:
      'Свечи и высоковольтные провода выделяются и выбираются кликом прямо на двигателе, а режим X-ray помогает рассмотреть детали.',
  },
];

export function AboutPage() {
  return (
    <Section padding={5}>
      <VStack gap={5} maxWidth="48rem" style={{margin: '0 auto', width: '100%'}}>
        <VStack gap={2}>
          <Heading level={1} type="display-2">
            О проекте ShiftTeam
          </Heading>
          <Text type="large" color="secondary">
            Веб-помощник для самостоятельного обслуживания автомобиля в гараже:
            понятные 2D-схемы и интерактивные 3D-модели узлов.
          </Text>
        </VStack>

        <Card padding={4}>
          <VStack gap={3}>
            <Heading level={2}>Как это устроено</Heading>
            <List hasDividers>
              {PRINCIPLES.map((principle) => (
                <ListItem
                  key={principle.label}
                  label={principle.label}
                  description={
                    <Text type="supporting" color="secondary">
                      {principle.description}
                    </Text>
                  }
                />
              ))}
            </List>
          </VStack>
        </Card>

        <Card variant="muted" padding={4}>
          <VStack gap={3}>
            <Heading level={2}>Что уже работает</Heading>
            <Text color="secondary">
              Полное руководство по замене свечей зажигания для ВАЗ-2107 1.5L:
              шесть пошаговых 2D-схем и интерактивная 3D-модель двигателя с
              анимацией и режимом X-ray.
            </Text>
            <HStack gap={2}>
              <Button
                label="Открыть инструкцию"
                href="/instruction/1"
                as={AppLink}
                variant="primary"
                size="sm"
              />
              <Button
                label="Каталог моделей"
                href="/catalog"
                as={AppLink}
                variant="secondary"
                size="sm"
              />
            </HStack>
          </VStack>
        </Card>
      </VStack>
    </Section>
  );
}
